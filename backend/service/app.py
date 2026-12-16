"""The text client's service: a small FastAPI app over ``service.game``.

The routes are:

- ``POST /api/sessions`` opens the dream with ``quest``, or starts at ``start`` (such as
  ``mjp02327.2``) for debugging, and returns the session's view. ``client`` says which client asks,
  ``text`` or ``3d``, and a quest in the 3D game takes no cohort. ``time_of_day`` says which time of
  day the 3D game's walk starts in, for the log;
- ``GET /api/sessions/{id}`` returns the current view, of the dream or a scene, so a reload doesn't
  lose the session;
- ``POST /api/sessions/{id}/dream`` answers the dream in the player's words;
- ``POST /api/sessions/{id}/goal`` confirms the dream's proposal, or takes a goal card, and returns
  the first scene;
- ``POST /api/sessions/{id}/cohort`` retags a quest as ``newcomer`` or ``team``;
- ``POST /api/sessions/{id}/picks`` records an option the player chose;
- ``POST /api/sessions/{id}/exits`` takes an exit, and returns the next scene;
- ``POST /api/sessions/{id}/arrival`` answers the question about the final tale, or skips it;
- ``POST /api/sessions/{id}/end`` gives up;
- ``POST /api/sessions/{id}/survey`` records the three end ratings and an optional comment.

Each call about a scene names it, so a stale click is refused rather than applied to the next
scene. Each route counts against one of the visitor's limits in ``service.limits``. Past it, or when
the service holds as many sessions as it may, the answer is 429 with ``Retry-After``. If ``client/dist`` holds a built client, the app serves it too, so one address plays.
Jaan decided on 1 December 2026 that it runs on localhost only for now, since the scenes quote the
tales. The public deployment puts it behind a reverse proxy.
"""

from __future__ import annotations

import time
from collections.abc import Callable
from pathlib import Path
from typing import Annotated, Any

from fastapi import APIRouter, Depends, FastAPI, HTTPException, Request
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from service.dream import MAX_WORDS_LENGTH
from service.game import ArrivalRating, Client, Cohort, Game, Session, SessionOver, TimeOfDay
from service.limits import DEFAULT_LIMITS, AddressLimits, Kind, Limits, Resting

CLIENT_DIST = Path(__file__).resolve().parent.parent / "client" / "dist"

# Far above any request a client makes: the longest holds 2,000 characters of the player's words.
MAX_BODY_BYTES = 64 * 1024


class StartRequest(BaseModel):
    start: str | None = Field(None, max_length=80, description="an episode to start from, such as mjp02327.2")
    seed: int | None = Field(None, description="the session's seed; random when not given")
    quest: bool = Field(False, description="open the dream and start from a confirmed goal")
    cohort: Cohort | None = None
    client: Client | None = Field(None, description="the client asking: the text prototype or the 3D game")
    time_of_day: TimeOfDay | None = Field(
        None, description="the time of day the 3D game's walk starts in, from the player's clock; logged for replay"
    )


class CohortRequest(BaseModel):
    cohort: Cohort


class PickRequest(BaseModel):
    scene: int
    option: str


class ExitRequest(BaseModel):
    scene: int
    exit: str
    expectation: str | None = Field(None, max_length=2000)


class DreamRequest(BaseModel):
    text: str = Field(min_length=1, max_length=MAX_WORDS_LENGTH)


class GoalRequest(BaseModel):
    card: str | None = Field(None, max_length=80)


class ArrivalRequest(BaseModel):
    scene: int
    answer: str | None = Field(None, max_length=MAX_WORDS_LENGTH, description="optional; logged as no answer")
    continue_playing: bool = False
    rating: ArrivalRating | None = None


SurveyRating = Annotated[int, Field(strict=True, ge=1, le=5)]


class SurveyRequest(BaseModel):
    control: SurveyRating
    understanding: SurveyRating
    trust: SurveyRating
    comment: str | None = Field(None, max_length=MAX_WORDS_LENGTH)


def session_view(session: Session) -> dict[str, Any]:
    """Return the current phase and what the player can see or act on."""
    with session.lock:
        common = {"session": session.id, "seed": session.seed, "over": session.over}
        if session.cohort:
            common["cohort"] = session.cohort
        if session.survey:
            common["survey"] = session.survey
        if session.jump_cap is not None:
            common["walk"] = {"jumps": session.current.index, "cap": session.jump_cap}
        if not session.scenes:
            assert session.dream is not None
            return {**common, "phase": "dream", "dream": session.dream.view()}
        return {**common, "phase": "scene", **_scene_view(session)}


def _scene_view(session: Session) -> dict[str, Any]:
    shown = session.current
    return {
        "index": shown.index,
        "played": [s.spec["episode"]["record_id"] + "." + str(s.spec["episode"]["episode"]) for s in session.scenes],
        "spec": shown.spec,
        "thread_card": shown.card,
        "made": shown.made,
        "picks": shown.scene.picks,
        "open_exits": [exit_["id"] for exit_ in shown.scene.open_exits()],
        "goal": session.goal.view() if session.goal else None,
        "meter": shown.meter,
        "arrival": {"question": shown.arrival} if shown.arrival else None,
    }


def create_app(
    game: Game,
    client_dist: Path = CLIENT_DIST,
    *,
    limits: Limits = DEFAULT_LIMITS,
    clock: Callable[[], float] = time.monotonic,
) -> FastAPI:
    app = FastAPI(title="Vanahalv text client service", version="0.1.0", max_body_size=MAX_BODY_BYTES)
    app.state.game = game
    addresses = AddressLimits(limits, clock)

    def limited(kind: Kind) -> Any:
        async def count(request: Request) -> None:
            addresses.take(kind, request.client.host if request.client else None)

        return Depends(count)

    # The routes that count as plain calls. Starting a session and answering the dream have limits of their own.
    api = APIRouter(dependencies=[limited("call")])

    @app.exception_handler(Resting)
    async def resting(_: Request, error: Resting) -> JSONResponse:
        return JSONResponse({"detail": str(error)}, 429, {"Retry-After": str(error.seconds)})

    @api.get("/api/health")
    def health() -> dict[str, Any]:
        return {"ok": True, "composer": game.mode, "store_digest": game.store.digest, "run": game.run_dir.name}

    @app.post("/api/sessions", dependencies=[limited("session")])
    def start(request: StartRequest) -> dict[str, Any]:
        try:
            session = game.start(
                request.start,
                request.seed,
                quest=request.quest,
                cohort=request.cohort,
                client=request.client,
                time_of_day=request.time_of_day,
            )
        except (ValueError, LookupError, FileNotFoundError) as error:
            raise HTTPException(422, str(error)) from error
        return session_view(session)

    def _session(session_id: str) -> Session:
        try:
            return game.session(session_id)
        except KeyError as error:
            raise HTTPException(404, str(error)) from error

    @api.get("/api/sessions/{session_id}")
    def current(session_id: str) -> dict[str, Any]:
        return session_view(_session(session_id))

    @app.post("/api/sessions/{session_id}/dream", dependencies=[limited("dream")])
    def dream(session_id: str, request: DreamRequest) -> dict[str, Any]:
        _session(session_id)
        try:
            return session_view(game.dream_answer(session_id, request.text))
        except (SessionOver, ValueError) as error:
            raise HTTPException(409, str(error)) from error

    @api.post("/api/sessions/{session_id}/goal")
    def goal(session_id: str, request: GoalRequest) -> dict[str, Any]:
        _session(session_id)
        try:
            return session_view(game.confirm_goal(session_id, request.card))
        except (LookupError, ValueError, FileNotFoundError) as error:
            raise HTTPException(409, str(error)) from error

    @api.post("/api/sessions/{session_id}/arrival")
    def arrival(session_id: str, request: ArrivalRequest) -> dict[str, Any]:
        _session(session_id)
        try:
            return session_view(
                game.answer_arrival(session_id, request.scene, request.answer, request.continue_playing, request.rating)
            )
        except (SessionOver, ValueError) as error:
            raise HTTPException(409, str(error)) from error

    @api.post("/api/sessions/{session_id}/end")
    def end(session_id: str) -> dict[str, Any]:
        _session(session_id)
        return session_view(game.give_up(session_id))

    @api.post("/api/sessions/{session_id}/cohort")
    def cohort(session_id: str, request: CohortRequest) -> dict[str, Any]:
        _session(session_id)
        try:
            return session_view(game.set_cohort(session_id, request.cohort))
        except ValueError as error:
            raise HTTPException(409, str(error)) from error

    @api.post("/api/sessions/{session_id}/survey")
    def survey(session_id: str, request: SurveyRequest) -> dict[str, Any]:
        _session(session_id)
        ratings = {"control": request.control, "understanding": request.understanding, "trust": request.trust}
        try:
            return session_view(game.submit_survey(session_id, ratings, request.comment))
        except ValueError as error:
            raise HTTPException(409, str(error)) from error

    @api.post("/api/sessions/{session_id}/picks")
    def pick(session_id: str, request: PickRequest) -> dict[str, Any]:
        session = _session(session_id)
        try:
            game.pick(session_id, request.scene, request.option)
        except SessionOver as error:
            raise HTTPException(409, str(error)) from error
        except ValueError as error:
            raise HTTPException(409, str(error)) from error
        return session_view(session)

    @api.post("/api/sessions/{session_id}/exits")
    def take_exit(session_id: str, request: ExitRequest) -> dict[str, Any]:
        session = _session(session_id)
        try:
            game.take_exit(session_id, request.scene, request.exit, request.expectation)
        except SessionOver as error:
            raise HTTPException(409, f"the session is over: {error}") from error
        except ValueError as error:
            raise HTTPException(409, str(error)) from error
        return session_view(session)

    app.include_router(api)

    if (client_dist / "index.html").is_file():
        app.mount("/assets", StaticFiles(directory=client_dist / "assets"), name="assets")

        @app.get("/{path:path}", include_in_schema=False)
        def client(path: str) -> FileResponse:
            return FileResponse(client_dist / "index.html")

    return app
