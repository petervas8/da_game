# Maze Mayhem v2 · raw sheets

Built-in OpenAI image generation. Attach `art_src/style/style_ref.png` as image 1.
For each sheet use the common paragraph followed by its one building block.
Index cells in reading order. Keep the 16-cell originals unchanged.

Make an original pixel art production sprite sheet for Action Arcade. Image 1 is the style reference only. Match its chunky 90s arcade pixel clusters, deep blue-black closed outline, top-left golden edge light, three hard tones per material and purple shadows. Very low resolution designs enlarged nearest-neighbor. No people, text, letters, logos, borders, ground, cast shadow, gradients, blur, watermark, UI or scenery. Pure uniform #FF00FF chroma magenta everywhere behind and between separate sprites. No magenta in subjects. Big clear margins on all sides and wide blank gutters.
Square image with EXACTLY 16 unconnected object sprites, precisely arranged on an invisible even 4 columns by 4 rows grid, centred in equal cells. Extremely simple bold 32 pixel designs. Top down 3/4 overhead view like a classic tile-based RPG. Face straight DOWN towards viewer, show broad top and short front face, horizontal parallel edges, no isometric angles. Each object fills a near-square, except row 3 where first three objects are twice as wide as tall and fourth twice as tall as wide. Keep each inside its cell.

## `art_src/raw/props/mz2_nakatomato.png`

A cool steel-blue glass office tower during the Christmas party. Teal monitors, slate-blue partitions, cherry and gold accents.
Row 1: a large white photocopier with a paper tray; decorated Christmas tree with star; wooden post room pigeonholes filled with letters; black server rack with cyan lights.
Row 2: leafy office plant in a terracotta pot; pile of ribbon-wrapped gifts; rooftop AC machine with large round fan; padded navy swivel desk chair.
Row 3: wide office cubicle desk with chunky CRT computer and coffee; wide turquoise three seat sofa; wide luxury reception desk with phone; long red sports car seen directly from ABOVE with hood pointing down.
Row 4: closed steel elevator with split doors and red lamp; square cool blue wall sample with large simple flat navy top and blue glazed horizontal window on the front; flat square blue grey carpet tile swatch with subtle diagonal stitch; metal floor grille air vent.

## `art_src/raw/props/mz2_doomas_manor.png`

A lavish and gothic wedding manor, mahogany with rich oxblood velvet, brass, muted ivory.
Row 1: oak wine barrel; tiered wedding cake with red roses; ornate golden candelabra with cream candles; golden trophy cup with curling ram horns on a plinth.
Row 2: cast iron stove with saucepan; red velvet armchair; fancy wooden pendulum clock; leather trunk with brass clasps.
Row 3: wide black grand piano showing keys; wide white banquet table with roast chicken; wide oak bookshelves packed with old books; long top down double bed, pillows at top red quilt at foot.
Row 4: closed gothic double doors with red glass; square wall section with burgundy top and oak wainscoting and gold trim on front; flat square muted rosy parquet texture swatch; secret door shaped like a slightly ajar upright bookcase with glowing teal light inside.

## `art_src/raw/props/mz2_nostromop.png`

A beat-up retro sci-fi freighter. Heavy navy steel, cyan displays, orange accents, white ceramic.
Row 1: chunky white industrial cargo container; cylindrical power reactor with glowing teal core; large white medical supply chest with a red cross; double steel locker with vents.
Row 2: huge square extractor fan; bundle of bent steam pipes with valve; orange ship's cat curled on a basket of laundry; blue captain's swivel chair.
Row 3: wide bridge control panel with big radar screens; wide mess table with trays and ration cans; wide steel bunk with blue mattress and pillow; long vertical cryo capsule viewed from above with rounded ends and teal glass.
Row 4: circular steel airlock sealed shut with red lock lamp; square wall sample with dark teal metal top and layered steel plating with pipes on front; flat square blue gray brushed deck floor panel texture swatch; green slime puddle with bubbles.

## `art_src/raw/props/mz2_incontinental.png`

A posh art deco hotel, deep navy marble and brass, touches of violet velvet and rich teal.
Row 1: bellhop trolley with luggage; beagle puppy sitting on a red velvet cushion; big black loudspeaker with violet cones; front loading commercial washing machine.
Row 2: potted palm in a gold urn; heavy combination safe; tailor's dress form mannequin; purple plush armchair.
Row 3: wide black marble reception counter with bell and stacks of coins; wide cocktail bar with bottles; wide teal tufted sofa; long vertical marble bathtub filled with blue water and bubbles seen from above.
Row 4: closed brass elevator with fan motif and ruby lamp; square wall sample with dark midnight top and navy marble with gold trim on front; flat square cool grey marble texture swatch; flat large round gold pressed coin inset with star.

## `art_src/raw/props/mz2_tropic_blunder.png`

A fake jungle on an over-the-top war movie soundstage. Lush jade and olive foliage, warm timber bamboo, canvas and black film gear with yellow trim.
Row 1: vintage film camera with dual film reels on a short tripod; large lit movie studio spotlight with black barn doors; short broad coconut palm tree; mossy carved funny stone idol.
Row 2: red canvas director's chair; pair of battered oil drums; giant fern cluster; outdoor black concert speaker stack.
Row 3: wide stacked tan sandbag barricade; wide catering table with a spread of pineapples and summer drinks; wide sound mixing console with chunky sliders and coloured lights; long wooden canoe seen from directly above pointing down.
Row 4: closed bamboo double door with red lamp; square jungle wall sample with broad jade leaves on top and bamboo palisade front; flat square muted khaki dirt floor texture swatch; squat black stage fog machine emitting a puff of white smoke.

## `art_src/raw/props/mz2_tropic_blunder_tools.png`

Separate sheet with the same style reference. Full prompt below.

Make an original pixel art production sprite sheet for Action Arcade. Image 1 is the style reference only. Match its chunky 90s arcade pixel clusters, deep blue-black closed outline, top-left golden edge light, three hard tones per material and purple shadows. Very low resolution designs enlarged nearest-neighbor. No people, text, letters, logos, borders, ground, cast shadow, gradients, blur, watermark, UI or scenery. Pure uniform #FF00FF chroma magenta everywhere behind and between separate sprites. No magenta in subjects. Big clear margins on all sides and wide blank gutters.
Wide horizontal image of EXACTLY THREE separate 32x32 game item sprites in one straight row. Equal scale and big margins, front-facing, see top and front in shallow 3/4 view. Left: a wheeled tropical donut snack cart with a teal green and cream striped awning and a plentiful display of brightly iced pink donuts, with a banana leaf decoration on top and two black wheels. Center: the identical cart, same size, with a completely empty dark tray and faded grey awning. Right: square solid wooden movie-set prop box with pale wood plank lid, dark front face and chunky diagonal X bracing, reinforced teal corners, a single pasted black and white movie clapperboard sticker. Use very few details and strong large shapes for the tiny size.

## Derived masters

The five `art_src/raw/props/mz2_<building>_tiles.png` files are intermediate tile
masters prepared by `art_src/specs/mz2_kits.py` from the last row of each building
sheet. The script aligns seams, cuts front faces, samples floor grain, builds
jambs and start pads, and adds a lock and opening to the gate. The furniture,
trick overlays and cart tools use boxes from the untouched sheets directly.
See the [build instructions](../specs/maze_v2_kits.md#rebuild-and-review).
