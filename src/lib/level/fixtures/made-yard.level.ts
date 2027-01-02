// The yard of everything built in code (../../made/), invented. Nothing here comes from a tale. Each
// made thing, place and person stands in it once, by the rules a level places them by, so that they
// can be seen together, walked round, carried and changed. Interact beside a thing that has several
// states goes on to its next, and the book is read.
//
// Ground: first a yard seen from above, x -26 to 0 and z -10 to 10. Tools lie along its north side,
// the furniture and the fires stand in the middle, and the people keep to the south. Its gate in the
// east leads onto a lane seen from the side, along x at z 0: over the bridge, over the folded forest,
// past the pond and under the trees, to a green seen from above, x 128 to 228 and z -24 to 86, where
// the large places stand, and along its south side what a road leads past that isn't what it seems.
// The bell at its far end ends the level.

import { HANG } from "../../made/things/milldam";
import { defineLevel, placeBook, placeMade, placePerson, type ActorDef, type InteractionDef, type ObjectDef, type ShapeDef, type WorldState } from "@vanahalv/level";

const GROUND = "#4c5333";
const LANE = "#4c5333";
const FENCE = "#4a3f33";

/** A made thing and where it stands: its id, its name in both languages, x, z, its turn, and more. */
type Row = readonly [id: string, en: string, et: string, x: number, z: number, yaw?: number, more?: { y?: number; state?: string; reach?: number }];

const YARD: readonly Row[] = [
  // Tools and what is carried, along the north side.
  ["giant-axe", "the giant's axe", "hiiglase kirves", -24, -7.6],
  ["huge-spade", "the huge spade", "tohutu labidas", -21.4, -7.8],
  ["harrow", "the harrow", "äke", -19, -7.6],
  ["ladder", "the ladder", "redel", -17.2, -7.4],
  ["auger", "the auger", "oherdi", -15.8, -7.4],
  ["long-nail", "the long nail", "pikk nael", -14.8, -7.4],
  ["iron-ladle", "the iron ladle", "raudkulp", -13.6, -7.4],
  ["copper-wire", "the copper wire", "vasktraat", -12.4, -7.4],
  ["plain-stick", "the stick", "kepp", -11, -7.4],
  ["finger-stick", "the finger-thin stick", "sõrmejämedune pulk", -9.8, -7.4],
  ["soap", "the soap", "seep", -8.9, -7.4],
  ["splitting-bench", "the splitting bench", "lõhkuv pink", -7, -7.4],
  // Furniture, and what stands on the table.
  ["plain-table", "the table", "laud", -21, -2.2],
  ["bread-loaf", "the loaf", "leivapäts", -21.3, -2.2, 0, { y: 0.75 }],
  ["wooden-bowl", "the wooden bowl", "puukauss", -20.85, -2.1, 0, { y: 0.75 }],
  ["clay-bowl", "the clay bowl", "savikauss", -20.55, -2.3, 0, { y: 0.75 }],
  ["plain-bench", "the bench", "pink", -21, -3.2],
  ["plain-stool", "the stool", "järi", -18.6, -2.4],
  ["plain-bed", "the bed", "voodi", -16.6, -3],
  ["tall-box", "the tall box", "kõrge kast", -14, -3],
  ["giant-tub", "the giant's tub", "hiiglase tõrs", -11.6, -3],
  ["dipper", "the dipper", "kopsik", -10.2, -2.6],
  ["food-vessel", "the food vessel", "toidunõu", -9.4, -2.6],
  ["bread-peel", "the bread peel", "leivalabidas", -7.8, -2.6],
  // Between the two rows: what tales turn on, and what a horse draws.
  ["old-gun", "the old gun", "vana püss", -23.6, -5.2],
  ["harness", "the harness", "hoburakend", -21.6, -5.2],
  ["fiddle", "the fiddle", "viiul", -19.8, -5.2],
  ["playing-cards", "the cards", "mängukaardid", -18.4, -5.2],
  ["wooden-cross", "the wooden cross", "puurist", -17.2, -5.2],
  ["horse-skull", "the horse's skull", "hobuse pealuu", -15.4, -5.2],
  ["cow-skull", "the cow's skull", "lehma pealuu", -13.4, -5.2],
  ["rooster-skull", "the rooster's skull", "kuke pealuu", -11.8, -5.2],
  ["horse-cart", "the cart", "vanker", -5, -4.9, 0, { reach: 2.6 }],
  ["chalk-cross", "the cross on the board", "rist laual", -3, -7.94, 0, { y: 1 }],
  // Fires, each with a light of its own from the level.
  ["open-hearth", "the hearth", "lahtine kolle", -21, 1.4],
  ["glowing-coals", "the glowing coals", "hõõguvad söed", -18.8, 1.4],
  ["coals-scattered", "the scattered coals", "laiali söed", -17, 1.4],
  ["campfire", "the fire by the road", "lõke tee ääres", -12.8, 1.4],
  ["shirt-of-coals", "the shirt of coals", "särgitäis süsi", -15, 1.4, 0, { state: "full" }],
  ["coals-in-shirt", "the coals for a shirt", "söed särgi jaoks", -16, 2.4],
  ["fire-shovel", "the fire shovel", "söelabidas", -13, 1.4],
  // A board that is bored through, with the auger in it, and a bench for four.
  ["bored-board", "the board in the wall", "laud seinas", -9.8, 0.6],
  ["auger-standing", "the auger in the board", "oherdi laua sees", -9.8, 0.6],
  ["short-bench", "the short bench", "lühike pink", -6.6, 1.4],
  // What a smith has about him at night, and a long nail that is stuck fast.
  ["tin-lantern", "the lantern", "latern", -8.2, 1.4],
  ["wall-lantern", "the lantern on the board", "latern laual", -2.65, -7.94, 0, { y: 1.3 }],
  ["nail-in-wood", "the nail that is stuck", "kinni jäänud nael", -4.4, 1.4],
  // Hides, cloth and what is plaited, nearest the people.
  ["raw-hide", "the raw hide", "toornahk", -23.6, 3.4],
  ["man-sack", "the sack", "kott", -21.4, 3.4],
  ["rope", "the rope", "köis", -20, 3.4],
  ["chaff-basket", "the basket for chaff", "aganakorv", -18.6, 3.4],
  ["bast-strips", "the bast strips", "niineribad", -17, 3.4],
  ["bast-shoes", "the bast shoes", "viisud", -15.6, 3.4],
  ["bath-whisk", "the bath whisk", "vihk", -14.4, 3.4],
  ["washing-bat", "the washing bat", "pesukurikas", -13.2, 3.4],
  ["silk-kerchief", "the silk kerchief", "siidrätt", -11.8, 3.4],
  ["little-hat", "the little hat", "väike kübar", -10.6, 3.4],
  ["greatcoat", "the greatcoat", "sinel", -8.8, 3.4],
  ["iron-clothes", "the iron clothes", "raudriided", -6.4, 3.4],
  // What an old woman sets before two children, what goes through her keyhole, and her stick.
  ["porridge-bowl", "the bowl of porridge", "pudrukauss", -3.2, 1.4],
  ["roast-bird", "the roast bird", "küpsetatud lind", -2, 1.4],
  ["great-pie", "the great pie", "suur pirukas", -4.8, 3.4],
  ["boys-hat", "the boy's hat with berries", "poisi kübar marjadega", -3.6, 3.4],
  ["berry-basket", "the berry basket", "marjakorv", -1.2, 3.4],
  ["keyhole-twig", "the leafy twig", "lehtedega raag", -2.4, 3.4],
  ["through-the-keyhole", "what sticks out of the keyhole", "mis lukuaugust välja ulatub", -2.7, -7.94, 0, { y: 0.8 }],
  ["gnarled-stick", "the gnarled stick", "konksus kepp", -3.4, -7.82],
];

const LANE_THINGS: readonly Row[] = [
  ["stone-bridge", "the stone bridge", "kivisild", 14, 0],
  ["folded-forest", "the folded forest", "kokku keeratud mets", 33, 0],
  ["opening-pond", "the pond", "tiik", 50, 0, 0, { reach: 4.5 }],
  // Trees and stacks beside the way, and across it only what she passes under or walks over.
  ["old-ash", "the old ash", "vana saar", 62, 0, 0, { state: "low", reach: 2.4 }],
  ["apple-tree", "the apple tree", "õunapuu", 69, -4],
  ["haystack", "the haystack", "heinakuhi", 75, -3],
  ["gatepost", "the gatepost", "väravapost", 79, -1.6, 0, { reach: 2 }],
  ["dry-pine", "the dead pine", "kuivanud mänd", 83.4, -4.4, 270],
  ["old-oak", "the old oak", "vana tamm", 88, -8],
  ["uprooted-spruce", "the uprooted spruce", "juurtega kuusk", 99, -4.4],
  ["snow-ground", "the snow on the ground", "lumi maas", 114, 0],
  ["snow-drift", "the snowdrift", "hang", 112, -4],
  ["old-ash-snow", "the snowy ash", "lumine saar", 117, 0, 0, { state: "high", reach: 2.4 }],
  ["work-sledge", "the work sledge", "tööregi", 121.6, -2.3, 0, { reach: 3 }],
  ["snowy-spruce", "the snowy spruce", "lumine kuusk", 109, -4.6],
  ["snowy-birch", "the snowy birch", "lumine kask", 123, -4],
  ["ash-by-the-lane-snow", "the ash by the lane", "saar tee ääres", 126, 0, 0, { reach: 2.4 }],
];

/** Whole places, on a green seen from above behind the lane. */
const GREEN_THINGS: readonly Row[] = [
  // The high ones along the back.
  ["bread-house", "the house of white bread", "saiamaja", 137, -15, 0, { reach: 5 }],
  ["bread-house-door", "the front door of white bread", "saiast välisuks", 143.6, -9],
  ["bread-house-low-door", "the low door of white bread", "saiast madal uks", 146, -9],
  ["bread-house-high-bite", "the higher bite", "ülemine ampsujälg", 143, -11.4],
  ["bread-house-low-bite", "the lower bite", "alumine ampsujälg", 145.4, -11.4],
  ["manor-house", "the manor", "mõis", 155.4, -15, 0, { reach: 7 }],
  ["river-bank", "the river bank", "jõekallas", 176, -15],
  ["robbers-house", "the robbers' house", "röövlite maja", 197, -14, 0, { reach: 6 }],
  ["lake-house", "the house by the lake", "maja järve ääres", 214.4, -15, 0, { reach: 5.6 }],
  ["old-devil", "the heap of branches", "oksahunnik", 224.9, -17, 0, { reach: 2.6 }],
  // Rooms, and what stands by itself, through the middle.
  ["way-down", "the way down", "tee maa alla", 137, 0, 0, { reach: 5.7 }],
  ["great-pit", "the great pit", "suur auk", 150, 0, 0, { reach: 5 }],
  ["manor-room", "the manor's room", "mõisa tuba", 163.5, 0, 0, { reach: 4 }],
  ["manor-kitchen", "the manor's kitchen", "mõisa köök", 172.5, 0, 0, { reach: 4 }],
  ["barrack-room", "the soldiers' quarters", "sõdurite magamisruum", 183, 0, 0, { reach: 4 }],
  ["guard-post", "the sentry box", "tunnimehe putka", 190, 0],
  ["farm-gate", "the farm gate", "talu värav", 198, 2, 0, { reach: 3 }],
  ["hell-room", "the room in hell", "põrgu tuba", 208, 0, 0, { reach: 4 }],
  ["ship-cabin", "the ship's cabin", "laevakajut", 216, 0, 0, { reach: 2.4 }],
  // The wide ones in front.
  ["lake-shore", "the lake shore", "järverand", 143, 15, 0, { reach: 6 }],
  ["hell-yard", "hell", "põrgu", 166, 15, 0, { reach: 7.4 }],
  ["under-yard", "the yard under the ground", "maa-alune õu", 182, 15, 0, { reach: 5.6 }],
  ["steamer", "the steamer", "aurulaev", 204.5, 14, 0, { reach: 5.4 }],
  ["jetty", "the jetty", "paadisild", 207, 17.96],
  ["net-poles", "the drying nets", "võrgud kuivamas", 220, 17],
];
/** What a road leads past, along the green's south side: the devils in disguise, and what goes with them. */
const ROAD_THINGS: readonly Row[] = [
  // The mill pond, with its dam where that stands in it, and the stone to reach the dam's beam from.
  ["mill-pond", "the mill pond", "veskitiik", 140, 35, 0, { reach: 5.4 }],
  ["mill-dam", "the mill dam", "veskipais", 144.05, 35.5, 0, { reach: 1.6 }],
  ["road-culvert", "the culvert", "truup", 147.6, 40.7, 0, { reach: 1.4 }],
  ["old-millstone", "the old millstone", "vana veskikivi", 144.05, 39.55, 24],
  ["sluice-beam", "the sluice", "lüüs", 150, 51, 0, { reach: 1.2 }],
  ["seat-for-six", "the bench with room for six", "pink kuuele", 153, 34, 270, { reach: 1.6 }],
  ["branch-heap", "the heap of branches", "oksahunnik", 163, 35, 0, { reach: 4 }],
  ["hanging-bough", "the bough to hang from", "rippumise oks", 163, 35],
  ["night-devil", "the dark hump", "tume küür", 172, 34, 0, { reach: 1.4 }],
  ["eyes-in-the-dark", "the eyes in the dark", "silmad pimedas", 172, 38.4, 0, { state: "tells", reach: 1.2 }],
  ["giant-footprint", "the giant's right footprint", "hiiglase parem jalajälg", 176.4, 33.4],
  ["giant-footprint-left", "the giant's left footprint", "hiiglase vasak jalajälg", 177.6, 34.6],
  ["hitching-posts", "the posts", "postid", 181, 38],
  ["pole-fence", "the long fence", "pikk aed", 184, 42],
  ["pole-fence-short", "the short fence", "lühike aed", 201, 42],
  ["stone-seat", "the stone to sit on", "istekivi", 181, 34, 0, { reach: 1.2 }],
  ["five-pebbles", "the pebbles that hop", "hüppavad kivikesed", 185, 34, 0, { reach: 1.2 }],
  ["old-willow", "the old willow", "vana paju", 191, 34],
  ["sand-scar", "the scar of sandstone", "liivakivist kallas", 201, 34],
  ["torn-bank", "the broken bank", "murtud kallas", 208, 34],
  ["far-smithy", "the smithy far off", "sepikoda kaugel", 214, 38],
  // Furthest south, a valley's: what grows on its side stands as high as it would there, and the branches lie on the green.
  ["storm-fall", "the storm-felled branches", "tormimurd", 140, 73, 0, { y: 1.3, reach: 7 }],
  ["bank-pine", "the pine with a long low limb", "pika madala oksaga mänd", 162, 73],
  ["wooded-slope", "what grows on a steep slope", "järsu nõlva taimed", 190, 73],
  // South of those: what stands on felled ground.
  ["willow-stump", "the willow stump", "pajukänd", 160, 50],
  ["felled-stumps", "the stumps", "kännud", 164.5, 50],
  ["split-logs", "the woodpile", "puuriit", 170, 49],
  ["splitting-block", "the splitting block", "puulõhkumispakk", 174.4, 50.4],
  ["stuck-axe", "the axe in the block", "kirves pakus", 174.4, 50.4, 25, { y: 0.43 }],
  ["fireweed", "the fireweed", "põdrakanep", 179.4, 50],
  ["driven-hole", "the hole in the ground", "auk maas", 184, 50],
  ["small-axe", "the small axe", "väike kirves", 187, 50.6],
  ["log-on-stump", "a log on a stump", "halg pakul", 189, 50],
  ["woodshed", "the woodshed", "puukuur", 195, 50.6],
  // Beside them, what grows on a wood's floor, ducks that lie on the grass here, and a room's worth of gold.
  ["old-stump", "the old stump", "vana känd", 207.4, 49],
  ["flat-stone", "the pale stone", "hele kivi", 205.4, 48.6],
  ["armful-of-wood", "the armful of wood", "sületäis puid", 209, 49],
  ["blueberry-shrub", "the blueberries", "mustikad", 211, 49],
  ["lingonberry-shrub", "the lingonberries", "pohlad", 212.6, 49],
  ["flock-of-ducks", "the ducks", "pardid", 216.4, 51, 0, { reach: 3 }],
  ["gold-heap", "the heap of gold", "kullahunnik", 221, 50],
  ["gold-by-a-wall", "the gold by a wall", "kuld seina ääres", 224.6, 50],
  ["flood-trunk", "the trunk a flood left", "suurveest jäänud puutüvi", 206, 50],
  // In the far corner, a farm in winter.
  ["lane-rail", "the rail across the lane", "latt üle tee", 208, 64, 0, { reach: 1.8 }],
  ["stump-snow", "the wiped stump", "puhtaks pühitud känd", 204.6, 64],
  ["pole-fence-end", "the fence's end post", "aia otsapost", 212.4, 64],
  ["pole-fence-snow", "the snowy fence", "lumine aed", 216, 64],
  ["garden-fence-snow", "the snowy garden fence", "lumine aiaaed", 221, 64],
  ["chipped-bowl", "the chipped bowl", "täkkega kauss", 199, 61],
  ["clean-bowl", "the clean bowl", "puhas kauss", 200.2, 61],
  ["bowl-stack", "the pile of bowls", "kausivirn", 201.4, 61],
  ["bread-half", "the half loaf", "pool pätsi", 202.6, 61],
  ["bread-piece", "the piece of bread", "leivatükk", 203.8, 61],
  ["porridge-steam", "the steam", "aur", 205, 61],
  ["traveller-fire", "the traveller's fire", "rändaja lõke", 206.6, 61],
  ["coal-runners", "the rolling coals", "veerevad söed", 208.2, 61],
  ["chopping-block", "the chopping block", "raiepakk", 200, 64],
  ["woodpile-snow", "the snowy woodpile", "lumine puuriit", 197, 64],
  ["apple-tree-winter", "the bare apple tree", "raagus õunapuu", 192, 64],
  ["apple-tree-winter-bent", "the bent apple tree", "kõver õunapuu", 187, 64],
  // West of it the two brothers' houses: what fits into them, and the light that falls out of them.
  ["poor-room", "the poor man's room", "vaese mehe tuba", 149, 60, 0, { reach: 5 }],
  ["low-shelf", "the low shelf", "madal riiul", 157, 60],
  ["bed-low", "the low bed", "madal voodi", 160, 60],
  ["long-bench", "the long bench", "pikk pink", 163.6, 60],
  ["long-table", "the long table", "pikk laud", 168, 60, 0, { reach: 2 }],
  ["loose-shutter", "the loose shutter", "lahtine aknaluuk", 173, 60, 0, { reach: 2 }],
  ["latch-door", "the door with a latch", "riiviga uks", 176, 60, 0, { reach: 2 }],
  ["window-light", "light from a window", "valgus aknast", 179, 60],
  ["door-light", "light from a door", "valgus uksest", 181.4, 60],
  ["door-light-snow", "light from a door on snow", "valgus uksest lumel", 183.8, 60],
  ["floor-light", "light on a floor", "valgus põrandal", 186.2, 60],
  ["farmhouse-panes", "the farmhouse's windows", "talumaja aknad", 172, 55, 0, { reach: 5 }],
  ["rich-windows", "the rich house's windows", "rikka maja aknad", 152, 55, 0, { reach: 8 }],
  // And the poor house's door as it is seen from the room, with the light at it.
  ["flying-sparks", "the flying sparks", "lendavad sädemed", 188.6, 60],
  ["flying-fire", "the flying fire", "lendav tuli", 191, 60],
  ["farmhouse-doorway", "the farmhouse's door frame", "talumaja ukseraam", 179, 55, 0, { reach: 4 }],
  ["farmhouse-door-low", "the farmhouse's door, cut low", "talumaja madalaks lõigatud uks", 183, 55, 0, { reach: 4 }],
  ["farmhouse-door-snowlight", "light from the snow at a door", "lume valgus uksel", 187, 55, 0, { reach: 4 }],
  ["farmhouse-door-fire", "firelight from a door", "tulevalgus uksest", 191, 55, 0, { reach: 4 }],
  ["trodden-bank", "the trodden snow", "tallatud lumi", 196, 57, 0, { reach: 4 }],
  // A room's oven, by itself. Its mouth is towards the green.
  ["baking-oven", "the baking oven", "leivaahi", 220, 50, 0, { reach: 2 }],
];
/** Those that bring their own ground, dug below the rest: how long and deep a square the green leaves open for each. */
const DUG: Readonly<Record<string, readonly [long: number, deep: number]>> = { "river-bank": [18, 11], "way-down": [10.6, 10], "great-pit": [14, 12], "lake-shore": [24, 14], steamer: [23, 6], "hell-yard": [16, 12], "under-yard": [12, 8.98], "mill-pond": [8.6, 6.3], "driven-hole": [0.84, 0.84], "branch-heap": [4.6, 4] };

/** Everybody, doing what they can do. */
type Person = readonly [id: string, en: string, et: string, x: number, z: number, does?: string, yaw?: number];
const PEOPLE: readonly Person[] = [
  ["man-plain", "the man", "mees", -22.5, 5, "chop", 40],
  ["man-bareheaded", "the bareheaded man", "paljapäine mees", -20.5, 6.4, "carry", 20],
  ["man-young", "the young man", "noor mees", -18.5, 5, "pull", 90],
  ["man-stout", "the stout man", "tüse mees", -21, -2.99, "sit", 0],
  ["man-poor", "the poor man", "vaene mees", -15.6, 6.9, "bear-shirt", 30],
  ["man-rich", "the rich man", "rikas mees", -13.2, 6.1, "try-fold", 60],
  ["woman-plain", "the woman", "naine", -16.5, 6.4, "carry", 30],
  ["woman-young", "the young woman", "noor naine", -18.6, -2.17, "sit", 0],
  ["woman-tall", "the tall woman", "pikk naine", -14.5, 5, "pray", 60],
  ["boy", "the boy", "poiss", -12.5, 7.6, "throw", 40],
  ["girl", "the girl", "tüdruk", -11, 6, "carry", 20],
  ["man-old", "the old man", "vanamees", -9.4, 7.6, undefined, 60],
  ["woman-old", "the old woman", "vanaeit", -7.8, 6, "lift", 30],
  ["witch", "the witch", "nõid", -6.2, 7.6, "beckon", 20],
  ["witch-humped", "the witch with a hump", "küürakas nõid", -7.3, 9.2, "walk", 90],
  ["traveller-tall", "the tall traveller", "pikk rändur", -4.4, 6, "shovel", 60],
  ["traveller-bent", "the bent traveller", "küürus rändur", -2.6, 7.6, undefined, 40],
  ["king", "the king", "kuningas", -23.6, 7.6, "point", 30],
  ["soldier", "the soldier", "soldat", -17.4, 8.4, "guard", 20],
  ["gentleman", "the gentleman", "saks", -14.8, 8.4, "plead", 40],
  ["priest", "the priest", "papp", -10.2, 9, "bless", 20],
  ["strongman", "the strong man", "vägimees", -3.6, 9, "lift", 30],
  ["thumb-man", "the man as big as a thumb", "pöidlapikkune mees", -13.4, 4.6, undefined, 60],
  // The devils stand on the green, by themselves.
  ["devil", "the devil", "vanahalv", 220.5, 4, "sleep", 40],
  ["devil-small", "the shrunken devil", "kokkutõmbunud vanapagan", 222.3, 3.4, undefined, 40],
  ["devil-three", "the devil with three heads", "kolme peaga vanapagan", 223, 5.8, "strike", 40],
  ["devil-six", "the devil with six heads", "kuue peaga vanapagan", 220.4, 8.2, undefined, 40],
  ["devil-twelve", "the devil with twelve heads", "kaheteistkümne peaga vanapagan", 224.4, 10.4, undefined, 40],
  ["stepmother", "the stepmother", "võõrasema", 219.8, -6.5, "reach", 30],
  ["stepmother-devil", "the devil in the stepmother's clothes", "vanapagan võõrasema riietes", 222, -6.5, undefined, 30],
];

const placed = [
  ...YARD.map((r) => ({ row: r, location: "yard" })),
  ...LANE_THINGS.map((r) => ({ row: r, location: "lane" })),
  ...[...GREEN_THINGS, ...ROAD_THINGS].map((r) => ({ row: r, location: "green" })),
].map(({ row: [id, , , x, z, yaw = 0, more = {}], location }) => placeMade(id, { id, name: id, location, at: { x, z, ...(more.y ? { y: more.y } : {}) }, yaw, ...(more.state ? { state: more.state } : {}) }));

// The book opens as she reads it, so it needs something to read.
const book = placeBook({ id: "book", name: "book", location: "yard", at: { x: -9.6, z: -5.2 }, passages: ["book-page"] });

const BELL: ObjectDef = {
  id: "bell",
  name: "bell",
  location: "green",
  at: { x: 226, z: 0, y: 0.8 },
  boxes: [
    { at: [0, 0.1, 0], size: [0.16, 0.2, 0.16], colour: "#b08d4a" },
    { at: [0, 0.28, 0], size: [0.02, 0.16, 0.02], colour: "#3b3026" },
  ],
};

/**
 * For each thing with several states, an interaction that goes on to the next. What she can carry is
 * picked up instead. One that stands back from the lane is changed from the lane beside it, and a
 * place on the green from the ground before it, as far off as its row says.
 */
function goesOn({ id, location, at, carry, solidIn: states = [], state }: ObjectDef): InteractionDef[] {
  if (carry || states.length < 2) return [];
  const next = (now: string | undefined) => states[(states.indexOf(now ?? state ?? "") + 1) % states.length]!;
  const front = location === "green" ? (rowOf(id)?.[6]?.reach ?? 4) : null;
  const back = location === "lane" && Math.abs(at.z) > 2;
  return [
    {
      id: `change-${id}`,
      target: front !== null ? { place: { location, x: at.x, z: at.z + front, y: 0.8 } } : back ? { place: { location, x: at.x, z: -0.5, y: 0.8 } } : { object: id },
      prompt: "change",
      reach: front !== null ? 1.8 : (rowOf(id)?.[6]?.reach ?? 1.8),
      act: (ctx) => ({ objects: { [id]: { state: next(ctx.world.objects[id]?.state) } } }),
    },
  ];
}

const ROWS = [...YARD, ...LANE_THINGS, ...GREEN_THINGS, ...ROAD_THINGS];
const rowOf = (id: string) => ROWS.find((r) => r[0] === id);
const named = (which: 1 | 2) => Object.fromEntries([...ROWS, ...PEOPLE].map((r) => [r[0], r[which]]));
const fence = (id: string, x: [number, number], z: [number, number]): ShapeDef => ({ id, at: [(x[0] + x[1]) / 2, 0.5, (z[0] + z[1]) / 2], size: [x[1] - x[0] || 0.15, 1, z[1] - z[0] || 0.15], colour: FENCE });
const ground = (id: string, x: [number, number], z: [number, number], colour: string): ShapeDef => ({ id, at: [(x[0] + x[1]) / 2, -1, (z[0] + z[1]) / 2], size: [x[1] - x[0], 2, z[1] - z[0]], colour });
/** Ground with openings in it: bands from one opening's edge to the next, each cut where an opening crosses it. */
function groundRound(id: string, [x0, x1]: [number, number], [z0, z1]: [number, number], open: readonly { x: [number, number]; z: [number, number] }[], colour: string): ShapeDef[] {
  const edges = [...new Set([z0, z1, ...open.flatMap((o) => o.z)])].sort((a, b) => a - b);
  return edges.slice(1).flatMap((to, i) => {
    const from = edges[i]!;
    const across = open.filter((o) => o.z[0] < to && o.z[1] > from).sort((a, b) => a.x[0] - b.x[0]);
    const starts = [x0, ...across.map((o) => o.x[1])];
    const ends = [...across.map((o) => o.x[0]), x1];
    return starts.flatMap((a, k) => (ends[k]! > a ? [ground(`${id}-${i}-${k}`, [a, ends[k]!], [from, to], colour)] : []));
  });
}
const GREEN_OPEN = [...GREEN_THINGS, ...ROAD_THINGS].flatMap(([id, , , x, z]) => {
  const dug = DUG[id];
  return dug ? [{ x: [x - dug[0] / 2, x + dug[0] / 2] as [number, number], z: [z - dug[1] / 2, z + dug[1] / 2] as [number, number] }] : [];
});
/** The floor below the dam, which lies lower than the grass. */
const MILL_FLOOR = { x: [144.7, 146], z: [32.78, 36.08] } as const;

const OBJECTS: readonly ObjectDef[] = [...placed.map((p) => p.object), book.object, BELL];
/** An older save lacks what the yard has got since, and may have what is gone from it. It has each thing the yard has, a new one where the yard starts with it. */
const withNew = (world: WorldState): WorldState => ({ ...world, objects: Object.fromEntries(OBJECTS.map((o) => [o.id, world.objects[o.id] ?? { place: { location: o.location, ...o.at }, state: o.state ?? "rest", yaw: o.yaw ?? 0 }])) });

export default defineLevel({
  format: 1,
  id: "made-yard",
  // Revision 2 put the book there, and revision 3 what stands along the green's south side, the board,
  // its auger, the short bench and the heap of branches. Revision 4 put the second pond there, and what
  // stands on felled ground. Revision 5 put the eyes in the dark there, the trunk a flood left, and a mill
  // pond and its dam in the place of both ponds, and in the yard two lanterns and the nail that is stuck. Revision 6 put a culvert below the dam.
  revision: 6,
  restores: [1, 2, 3, 4, 5].map((from) => ({ from, upgrade: withNew })),
  title: "title",
  languages: ["en", "et"],
  strings: {
    en: {
      title: "Yard of things built in code (invented)",
      yard: "Yard",
      lane: "Lane",
      green: "Green",
      change: "Change it",
      bell: "the bell",
      book: "the book",
      "ring-bell": "Ring the bell",
      "ending-bell": "The bell rings over the lane. That was everything.",
      "pit-fail": "Elli falls into the pit. Nobody climbs out of it alone.",
      "heap-fail": "Elli sinks in among the branches.",
      ...named(1),
    },
    // Invented test strings, pending a language review.
    et: {
      title: "Koodist ehitatud asjade õu (välja mõeldud)",
      yard: "Õu",
      lane: "Rada",
      green: "Aas",
      change: "Muuda",
      bell: "kell",
      book: "raamat",
      "ring-bell": "Löö kella",
      "ending-bell": "Kell heliseb üle raja. See oli kõik.",
      "pit-fail": "Elli kukub auku. Üksi sealt välja ei saa.",
      "heap-fail": "Elli vajub okste vahele.",
      ...named(2),
    },
  },
  variations: [{ id: "time", scope: "playthrough", options: ["daytime", "sunset", "evening", "night"], default: "daytime" }],
  locations: [
    { id: "yard", name: "yard", kind: "exterior", view: "iso", area: { x: [-26, 0], z: [-10, 10] } },
    { id: "lane", name: "lane", kind: "exterior", view: "side", area: { x: [0, 128], z: [-10, 6] } },
    { id: "green", name: "green", kind: "exterior", view: "iso", area: { x: [128, 228], z: [-24, 86] } },
  ],
  sources: [
    { id: "hearth-fire", object: "open-hearth", at: { x: -21, z: 1.4, y: 0.6 }, colour: "#ff9a4a", strength: 7, reach: 6, states: { cold: 0, stick: 0.3 } },
    { id: "camp-light", object: "campfire", at: { x: -12.8, z: 1.4, y: 0.7 }, colour: "#ff9a4a", strength: 5, reach: 5, states: { cold: 0, stick: 0 } },
    { id: "coals-light", object: "glowing-coals", colour: "#ff7a35", strength: 1.5, reach: 2, states: { dull: 0 } },
    { id: "scattered-light", object: "coals-scattered", at: { x: -17, z: 1.4, y: 0.3 }, colour: "#ff7a35", strength: 2.5, reach: 3, states: { dull: 0, "one-red": 0.1, cold: 0 } },
    { id: "oven-fire", object: "baking-oven", at: { x: 220, z: 51.2, y: 0.7 }, colour: "#ff6a34", strength: 6, reach: 5, states: { cold: 0, shut: 0.1 } },
    { id: "shirt-light", object: "shirt-of-coals", colour: "#ff7a35", strength: 2, reach: 2.5, states: { empty: 0 } },
  ],
  shapes: [
    ground("yard-ground", [-26, 0], [-10, 10], GROUND),
    fence("fence-west", [-26, -26], [-10, 10]),
    fence("fence-north", [-26, 0], [-10, -10]),
    fence("fence-south", [-26, 0], [10, 10]),
    fence("fence-east-north", [0, 0], [-10, -2.2]),
    fence("fence-east-south", [0, 0], [2.2, 10]),
    // A dark board for what is drawn on doors.
    { id: "dark-board", at: [-3, 0.95, -8], size: [1.1, 1.9, 0.12], colour: "#3a2c20" },
    // The lane's ground, left open where the pond brings its own.
    ground("lane-west", [0, 45.47], [-8, 6], LANE),
    ground("lane-east", [54.53, 128], [-8, 6], LANE),
    ground("pond-north", [45.47, 54.53], [-8, -3.53], LANE),
    ground("pond-south", [45.47, 54.53], [3.53, 6], LANE),
    ...groundRound("green-ground", [128, 228], [-24, 86], [...GREEN_OPEN, { x: [...MILL_FLOOR.x], z: [...MILL_FLOOR.z] }], GROUND),
    { id: "mill-floor", at: [145.35, -1.2, 34.43], size: [1.3, 1, 3.3], colour: "#3b3226" },
    // What the steamer floats on, over a bed of its own.
    { id: "harbour", at: [204.5, -0.9, 14], size: [23, 1.8, 6], colour: "#2f3a3d", water: true },
    { id: "harbour-bed", at: [204.5, -2, 14], size: [23, 0.4, 6], colour: "#2b2f27" },
    // The dry stream's bed under the heap of branches, and what Elli can hang from: the bough over it, and the beams of the sluice and of the mill dam.
    { id: "stream-bed", at: [163, -1.9, 35], size: [4.6, 1, 4], colour: "#5b5344" },
    { id: "bough-grip", at: [163, 2.3, 35], size: [5.4, 0.2, 0.3], colour: FENCE, grip: "branch", undrawn: true },
    { id: "beam-grip", at: [155.5, 2.3, 51], size: [2, 0.2, 0.3], colour: FENCE, grip: "branch", undrawn: true },
    { id: "mill-beam-grip", at: [144.05, HANG.top - 0.1, 35.5 + (HANG.from + HANG.to) / 2], size: [0.2, 0.2, HANG.to - HANG.from], colour: FENCE, grip: "branch", undrawn: true },
    fence("green-west-north", [128, 128], [-24, -2.2]),
    fence("green-west-south", [128, 128], [2.2, 86]),
    fence("green-north", [128, 228], [-24, -24]),
    fence("green-south", [128, 228], [86, 86]),
    fence("green-east", [228, 228], [-24, 86]),
    { id: "bell-post", at: [226.4, 0.65, 0], size: [0.12, 1.3, 0.12], colour: FENCE },
    { id: "bell-arm", at: [226.2, 1.2, 0], size: [0.5, 0.06, 0.06], colour: FENCE, solid: false },
    ...placed.flatMap((p) => p.shapes),
  ],
  actors: PEOPLE.map(([id, , , x, z, does, yaw]): ActorDef => ({ id, name: id, ...placePerson(id, does), location: x > 0 ? "green" : "yard", at: { x, z }, ...(yaw === undefined ? {} : { yaw }) })),
  objects: OBJECTS,
  books: [book.book],
  interactions: [
    ...placed.flatMap((p) => goesOn(p.object)),
    // It ends the level, so it is offered only while Elli faces the bell.
    { id: "ring-bell", target: { object: "bell" }, prompt: "ring-bell", consequential: true, act: () => ({ end: "bell-rung" }) },
  ],
  // The great pit's sides are sheer, and she catches no edge 3.5 m up.
  hazards: [
    { id: "great-pit-floor", area: { x: [145, 155], z: [-4, 4] }, below: -2, fail: "pit-fail" },
    { id: "in-the-heap", area: { x: [160.7, 165.3], z: [33, 37] }, below: -0.9, fail: "heap-fail" },
  ],
  checkpoints: [
    { id: "yard-start", location: "yard", at: { x: -14, z: 3.4 } },
    { id: "lane-start", location: "lane", at: { x: 3, z: 0 }, reach: { x: [2, 5], z: [-2, 2] } },
    { id: "by-the-forest", location: "lane", at: { x: 23, z: 0 }, reach: { x: [22, 24.5], z: [-2, 2] } },
    { id: "by-the-pond", location: "lane", at: { x: 42, z: 0 }, reach: { x: [41, 44], z: [-2, 2] } },
    { id: "green-start", location: "green", at: { x: 131, z: 0 }, reach: { x: [130, 133], z: [-2, 2] } },
  ],
  start: "yard-start",
  endings: [{ id: "bell-rung", text: "ending-bell" }],
  passages: [
    {
      id: "book-page",
      original: "Välja mõeldud leht: siin õues on kõik, mis on koodist ehitatud.",
      lang: "et",
      readings: { en: { text: "An invented page: this yard holds everything that is built in code.", phrases: ["An invented page: this yard holds everything ", "that is built in code."], by: "model", review: { status: "unreviewed" } } },
      ref: "INVENTED, no archive",
      credit: "Invented for tests",
      permission: "text",
      invented: true,
    },
  ],
});
