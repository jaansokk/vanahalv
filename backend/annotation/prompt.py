"""Prompts for reading one Seto tale.

Prompts v0 and v1 use schema v0 and differ only in their hook instructions. Prompt v2, from
30 November 2026, uses schema v1: it asks for what a playable scene needs, hooks with
facets, episodes sized for a scene, complete translations, and Seto names without
adjectives. Prompt v3 uses schema v2: one choice or none, more item functions and a wider
underworld. Prompt v4 uses schema v3 and adds a free-text place for the scene's visuals.
Old versions stay byte-identical, so earlier runs can be reproduced.

Every model gets the same user message, so all instructions live there. The Claude CLI
also gets the short ``SYSTEM_PROMPT`` in place of its default coding prompt. The Codex CLI
keeps its built-in instructions, which no flag replaces.
"""

from __future__ import annotations

from annotation.schema import (
    ACTIONS,
    ITEM_FUNCTIONS,
    ITEM_FUNCTIONS_V2,
    KINDS,
    MECHANICS,
    ROLES,
    ROLES_V1,
    SETTINGS,
    SETTINGS_V2,
)

PROMPT_VERSIONS = ("v0", "v1", "v2", "v3", "v4")
PROMPT_VERSION = PROMPT_VERSIONS[-1]
SCHEMA_FOR_PROMPT = {"v0": "v0", "v1": "v0", "v2": "v1", "v3": "v2", "v4": "v3"}

SYSTEM_PROMPT = "You are a careful annotator of folklore texts. You answer only with JSON."

_INSTRUCTIONS = """\
You will read one wonder tale recorded in Seto, a South Estonian language, in archival \
orthography. Split it into episodes and record who does what to whom in each, with exact \
Seto quotes as evidence. Also translate each episode into English. The output must match \
the JSON schema you are given (schema {schema_version}).

Read this telling, not the tale type. Record only what this text says, even where it \
departs from the usual plot. If a word is unclear, say so rather than guess a familiar plot.

Episodes
- A new episode begins when the situation turns: a new encounter, place, task, threat or \
change of fortune. A short tale may have two to four episodes, a long one up to about twelve.
- Give the episodes in order. Together they cover the whole tale. The first episode begins \
with the first sentence of the tale, after the title if there is one.
- start_quote: copy the first five to ten words of the episode exactly as written, with \
the same spelling, apostrophes, accents and punctuation. Never include a page marker, \
such as "pag. 18222." or "[18222]", in any quote.

Translation
- translation_en: translate the whole episode, sentence by sentence. Do not summarise, \
add or smooth over. Put [?] after any word you are unsure of. Keep personal names in Seto.
- summary_en: two or three sentences.

Characters
- List every character who acts, speaks or is acted upon, in "characters", once for the \
whole tale. A group that acts together, such as three brothers, can be one character.
- seto_name: the name or noun as it is written in the text, in one form that occurs there.
- kind: {kinds}.
- In each episode, give every character present one role for that episode. A character's \
role can change from one episode to the next. Roles:
{roles}

Actions
- List the main actions of each episode as agent, action and patient, using character IDs. \
Include actions carried in dialogue, such as threats, bargains and advice.
- quote: a short clause, three to twenty words, copied exactly from this episode, that \
states the action.
- object_en: the thing involved, such as "the bell", or null.
- Action types:
{actions}

Threat, magic objects, outcome
- threat_en: the danger in this episode, or null. magic_objects: objects with magical \
power, with seto_name as written. outcome_en: how the episode ends.

{hooks}
Do not use any tools. Answer with the JSON object only.
"""

# Prompt versions differ only in their hook instructions. v1, from 30 November 2026, asks for
# the narrative pattern rather than the plot, after Terra's v0 hooks read like summaries.
# Its examples avoid the cast and plots of the pilot's test tales.
_HOOKS = {
    "v0": """\
Hooks
- hooks: two to four abstract sentences that could link this episode to episodes of other \
tales. Use roles and actions, not names. For example: "A helper takes the hero's place to \
draw danger away."
""",
    "v1": """\
Hooks
- hooks: two to four sentences that each name a narrative pattern in this episode, so that \
it can be linked to episodes of other tales that share the pattern but not the plot.
- Write each hook with roles (hero, helper, antagonist, donor, victim and so on) and the \
relation between them: who acts for or against whom, how, and what it leads to.
- Leave out names, places, species and objects particular to this tale. Where an object \
matters, name its function instead, such as a magic object, a token or a warning sound.
- A hook should still be true of an episode in another tale with a different cast.
- Good hooks: "A helper takes the hero's place to draw danger away." "A false hero claims \
the hero's deed and is exposed by a token." "Breaking a prohibition lets the antagonist in."
- Not hooks: "A wolf carries the youngest son across the river." (a plot detail) "The \
princess hides the ring in the loaf." (names the cast and the object)
""",
}

# Prompt v2. Its examples avoid the casts, objects and tale types of the pilot's test tales.
_INSTRUCTIONS_V2 = """\
You will read one wonder tale recorded in Seto, a South Estonian language, in archival \
orthography. Split it into episodes and record who does what to whom in each, with exact \
Seto quotes as evidence. Also translate each episode into English, and note what a game \
scene built from the episode would need. The output must match the JSON schema you are \
given (schema {schema}).

Read this telling, not the tale type. Record only what this text says, even where it \
departs from the usual plot. If a word is unclear, say so rather than guess a familiar plot.

Episodes
- An episode is one place and one main encounter: what a short game scene of one to three \
minutes could show. A new episode begins when the situation turns: a new encounter, place, \
task, threat or change of fortune. Most episodes run to between 100 and 500 words of the \
Seto text. Split a longer stretch where the situation turns.
- Give the episodes in order. Together they cover the whole tale. The first episode begins \
with the first sentence of the tale, after the title if there is one.
- start_quote: copy the first five to ten words of the episode exactly as written, with \
the same spelling, apostrophes, accents and punctuation. Never include a page marker, \
such as "pag. 18222." or "[18222]", in any quote.
- setting: where the episode takes place:
{settings}
{place}- mechanic: the kind of scene the episode would make:
{mechanics}

Translation
- translation_en: translate the whole episode, sentence by sentence. Every sentence of the \
Seto text must appear in the translation, however long the tale. Do not summarise, shorten, \
add or smooth over, also near the end of a long tale. Put [?] after any word you are \
unsure of. Keep personal names in Seto.
- summary_en: two or three sentences.

Characters
- List every character who acts, speaks or is acted upon, in "characters", once for the \
whole tale. A group that acts together, such as three brothers, can be one character.
- seto_name: the noun or name alone, without any adjective before it, in the form of its \
first mention in the text.
- gloss_en: an English description, such as "the youngest daughter".
- type_en: a short generic noun for who or what the character is, as one would cast it in \
a game, such as girl, old man, king, witch, wolf, horse or giant. Use the same noun for the \
same kind of character.
- kind: {kinds}.
- In each episode, give every character present one role for that episode. A character's \
role can change from one episode to the next. Roles:
{roles}
- In a repeated sequence, such as two girls sent on the same errand or three brothers \
facing the same test, the one the tale favours is the hero, and the others are rivals, also \
in the episodes that follow a rival.

Actions
- List the main actions of each episode as agent, action and patient, using character IDs. \
Include actions carried in dialogue, such as threats, bargains and advice.
- quote: a short clause, three to twenty words, copied exactly from this episode, that \
states the action.
- object_en: the thing involved, such as "the apple", or null.
- Action types:
{actions}

{choices}
Threat, items, outcome
- threat_en: the danger in this episode, or null.
- items: the objects the episode turns on, magic or not, such as an apple, a feather, a \
flute or a needle. Leave out mere background. For each: seto_name, the noun alone as \
written in the text; gloss_en; magic, true or false; and function:
{functions}
- outcome_en: how the episode ends.

Hooks
- hooks: two to four hooks that each name one narrative pattern in this episode, so that \
it can be linked to episodes of other tales that share the pattern but not the plot.
- text: one move, in fewer than 12 words, in the present tense. Give a second move its \
own hook rather than joining two with "and" or "then".
- Write it with roles, such as hero, helper, antagonist, donor, victim or rival, and the \
relation between them.
- When the pattern turns on a common object, name it by its everyday name, such as an \
apple, a feather or a needle, with its function if that helps. Leave out names, places and \
details particular to this tale. A hook should still be true of another tale's episode.
- A hook may point back to an earlier episode of the same tale when the pattern depends on \
it, such as a test repeated or a rival who fails it.
- actions and roles: the action types and roles the hook turns on, from the lists above. \
object_en: the common object it names, or null.
- Good hooks: "A helper takes the hero's place to draw danger away." "A false hero is \
exposed by a token." "Breaking a prohibition lets the antagonist in." "A flute made from a \
bone reveals a murder."
- Not hooks: "A wolf carries the youngest son across the river." (a plot detail) "The \
hero escapes and then marries the princess." (two moves)

Do not use any tools. Answer with the JSON object only.
"""

# Prompts v2 and v3 differ in their choice instructions, the definition of the underworld and
# the item functions. v3, from 30 November 2026, asks for at most one choice, a real fork,
# after v2 gave choices in 60 of 86 episodes, many of them routine steps.
_CHOICES = {
    "v2": """Choices
- choices: the decisions a character makes in this episode that a player could make \
instead, such as whether to share, obey, open, flee or trust. Usually none or one, at most \
two. For each:
  - chooser: the character ID.
  - situation_en: the situation, in one sentence.
  - chosen_action and chosen_en: what the character does, as an action type and a short phrase.
  - quote: a short clause copied exactly from this episode that shows the choice.
  - alternative_action and alternative_en: the main thing the character could have done \
instead, as an action type and a short phrase.
  - alternative_in_tale: true if the tale itself shows the alternative, for example when \
another character makes the other choice, and false if you inferred it.
""",
    "v3": """\
Choice
- choice: the one decision in this episode that a player could most clearly make \
differently, or null. Most episodes have none. A choice is a real fork, where the character \
could plainly have done otherwise: share or refuse, obey or disobey, open or leave shut, flee \
or stay, trust or distrust. A routine step of the plot is not a choice.
  - chooser: the character ID.
  - situation_en: the situation, in one sentence.
  - chosen_action and chosen_en: what the character does, as an action type and a short phrase.
  - quote: a short clause copied exactly from this episode that shows the choice.
  - alternative_action and alternative_en: the other branch of the fork, as an action type \
and a short phrase. Both action types come from the list above, "other" is not allowed, and \
they must differ.
  - alternative_in_tale: true if the tale itself shows the alternative, for example when \
another character makes the other choice, and false if you inferred it.
""",
}

# Prompt v4, from 30 November 2026, is v3 with a free-text place, since the scene's visuals
# need to know which underworld, house or castle an episode is set in. Its examples avoid the
# test tales' places.
_PLACE = """\
- place_en: the particular place, in a few English words, as an artist drawing the scene \
would need it, such as "a giant's hall inside a hill" or "a smithy beside a mill". Say whose \
place it is, what it is made of or how it is reached, as far as the text tells, above all \
for an otherworldly place. Do not add details the text does not give. Use the same words for \
the same place in later episodes.
"""

_GLOSS_NOTE = """\
Below the Seto text is an Estonian machine translation, made by TartuNLP's model for \
Võro, a closely related language. It is often wrong, above all about animals and beings. \
Use it only as a hint. Where it disagrees with the Seto text, follow the Seto text, and \
take all quotes from the Seto text.
"""


def _bullets(items: dict[str, str]) -> str:
    return "\n".join(f"  - {name}: {meaning}" for name, meaning in items.items())


def instructions(version: str = PROMPT_VERSION) -> str:
    if version in ("v2", "v3", "v4"):
        later = version != "v2"
        return _INSTRUCTIONS_V2.format(
            schema=SCHEMA_FOR_PROMPT[version],
            choices=_CHOICES["v3" if later else "v2"],
            settings=_bullets(SETTINGS_V2 if later else SETTINGS),
            place=_PLACE if version == "v4" else "",
            mechanics=_bullets(MECHANICS),
            kinds=", ".join(KINDS),
            roles=_bullets(ROLES_V1),
            actions=_bullets(ACTIONS),
            functions=_bullets(ITEM_FUNCTIONS_V2 if later else ITEM_FUNCTIONS),
        )
    return _INSTRUCTIONS.format(
        hooks=_HOOKS[version],
        schema_version=SCHEMA_FOR_PROMPT[version],
        kinds=", ".join(KINDS),
        roles=_bullets(ROLES),
        actions=_bullets(ACTIONS),
    )


def user_prompt(seto_text: str, gloss_et: str | None = None, version: str = PROMPT_VERSION) -> str:
    """Build the user message for one tale, with or without the Estonian gloss."""
    parts = [instructions(version), "<seto_text>", seto_text.strip(), "</seto_text>"]
    if gloss_et is not None:
        parts += ["", _GLOSS_NOTE, "<estonian_gloss>", gloss_et.strip(), "</estonian_gloss>"]
    return "\n".join(parts) + "\n"
