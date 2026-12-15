# Action Arcade character prompts

The pilot used the built-in OpenAI image generator in Codex. These are the exact blocks.
Join blocks with one newline and omit headings. Use opaque output.

- For the original reference, use Shared style + Lineup with no attachments.
- For each pose sheet, attach `art_src/style/style_ref.png` first and `art_src/style/<id>.png` second. Use Shared style + subject + Grid + one of Move, Fight or that hero’s extra block.
- For a bust use the same attachments and Shared style + subject + Portrait + expression.
- For the offline size check only, use the last prompt by itself with the lineup as image 1.

For later heroes change the subject, signature poses and expression. For a green costume, replace the chroma phrase with "Solid uniform chroma magenta #ff00ff backdrop to all edges." Use the same key across one hero's sheets and portrait.

## Shared style

```text
Stylized concept, game art for Action Arcade. Draw ORIGINAL collectible action toys in punchy hand-pixelled 1990s arcade sprite art. Very squat 2.5 heads tall, huge expressive faces, big clenched fists, tiny sturdy legs, readable bold silhouettes. Aim for 56 logical pixels high per sprite with chunky visible square pixels like nearest-neighbor enlargement, consistent pixel grid, one dark plum-black continuous pixel outline. Use broad clean clusters, 3 flat cel tones per material, bright warm highlights upper left, cool shadows lower right. Rich saturated color. No texture, dithering, antialiasing, gradients or soft edges. Solid uniform chroma green #00ff00 backdrop to all edges. No floor, shadow, effects, text, lines between cells, watermark, borders or logos. No actor likenesses or movie costumes.
```

## Lineup

```text
Ultra wide landscape 3:1 aspect ratio lineup of EXACTLY FIVE different full body sprites in ONE horizontal row. All face screen RIGHT in three-quarter side view, idle, determined ready stance with fists down, both feet planted. Same height, shared baseline. Entire figures including props inside frame, generous empty green gaps. From left to right:
1 Stocky world-weary cop, receding brown buzz cut, dark stubble, white band-aid on forehead, tired scowl, dirty white tank top, dark brown slacks, chunky white bandaged bare feet, belt with gold badge and silver duct tape roll.
2 Massive muscleman, high black flat-top, dark olive face paint stripes, toothpick, olive vest open over bare pecs with bright red necktie, camo trousers, big boots, chunky toy rotary cannon on his shoulder.
3 Feisty bride with messy dark bun, torn white veil trailing behind, running mascara, fierce grin, ragged knee-length white dress, chunky red boots, hand wraps, thorny red bouquet and gold candelabra.
4 Slim masked harlequin in purple and teal split diamond suit and two-point bell hood, white mask with big cartoon eyes and a doodled grin, confetti pouches, holding a yellow rubber chicken.
5 Comically muscular black and white emperor penguin, enormous dark flipper biceps with fists, white belly, huge orange beak and webbed feet, black cool sunglasses, bright red headband knotted at back with two streaming tails, diagonal chest strap with three tiny silver fish.
```

## Tuxinator subject

```text
Use image 1 for style only. The ONLY subject is the exact hero from image 2: Tuxinator, comically muscular emperor penguin, dark navy flipper fists, white belly, golden cheeks, smug orange beak, orange webbed feet, black cool sunglasses, bright red headband with twin tails streaming to the left, diagonal brown strap with three dangling tiny silver fish. Keep the same round body, costume, palette, facial features and head size in all poses.
```

## McPain subject

```text
Use image 1 for style only. The ONLY subject is the exact hero from image 2: McPain, tired stocky cop, large blocky head, receding brown buzz cut, dark five o'clock shadow, white X bandage on forehead, heavy black brows, dirty white tank top, dark brown slacks, belt with gold badge and silver duct tape roll, bandaged bare feet with toes showing. Keep the same compact body, costume, palette, facial features and head size in all poses.
```

## Grid

```text
Draw a LANDSCAPE 1536 by 1024 sprite sheet. EXACTLY SIX full body sprites arranged in a precise 3 column by 2 row grid, invisible equal square cells. One sprite centered per cell with wide empty green margins. Figure standing height 360 pixels, identical scale throughout, feet at same baseline each row, all facing RIGHT like reference. No crops. Do not mirror. No trailing lines or effects.
```

## Move

```text
The first FOUR form a side-scrolling sprint cycle. Same forward lean at waist, same head position. Alternate which arm and foot are in front! Show feet well separated from body.
TOP LEFT: Run contact A. Great long split stride, near leg straight forward heel touching ground at right, far foot kicked back left. Near fist swung BACK behind body, far fist pumped forward.
TOP MIDDLE: Passing A. Short compressed running step, near foot planted under hips, far knee lifted forward, near fist beside waist.
TOP RIGHT: Run contact B. Opposite limbs to first pose! Great long split stride, near leg thrown BACK to left and far heel stretched forward to right. Large near fist pumped FORWARD crossing chest, far arm behind.
BOTTOM LEFT: Passing B. Short compressed running step, far foot planted under hips, near knee lifted high and forward, near arm bent elbow by waist.
BOTTOM MIDDLE: Normal standing IDLE, copy image 2 precisely.
BOTTOM RIGHT: Jump rising, both fists high overhead, knees tucked up.
```

## Fight

```text
TOP LEFT: Haymaker wind-up. Lean BACK to left, near fist cocked all the way back high behind shoulder, other fist guards chin. Eyes to right.
TOP MIDDLE: Powerful straight punch to RIGHT. Lunge, fully stretch horizontal arm and huge closed fist out to the right, far past face.
TOP RIGHT: Falling. Legs dangle behind, arms extended out either side wide for balance. Startled expression.
BOTTOM LEFT: Hurt recoil. Knocked BACK, bend backwards, head tipped up to sky, mouth wide open in pain, arms thrown back.
BOTTOM MIDDLE: Guard, hunkered low defending, both forearms crossed in front of face.
BOTTOM RIGHT: Dazed KO. Slumped sitting on rump, both legs straight out on ground pointing right, head drooping. No stars.
```

## Tuxinator extra

```text
TOP LEFT: Power up windup. Wide crouch, shoulders hunched head down, both big fists clenched together low in front of belly.
TOP MIDDLE: Power release! Double biceps bodybuilding flex with both arms raised into a strong W shape, chest puffed out, beak wide open roaring.
TOP RIGHT: Action, extend one arm forward to screen right to toss an unseen object with open hand.
BOTTOM LEFT: Victory. Stand tall, huge grin, near fist raised triumphantly beside head, other fist on hip.
BOTTOM MIDDLE: Same victory but pump that fist straight up above head, keep other hand on hip and feet planted in identical position.
BOTTOM RIGHT: Normal idle like reference.
```

## McPain extra

```text
TOP LEFT: Big special windup. Lean back, lifting a chunky bright silver duct tape roll high above head ready to fling it.
TOP MIDDLE: Special release. Lunge forward, throw the chunky silver duct tape roll toward the right, roll just leaving the fingertips. No effects.
TOP RIGHT: Action, extend one arm forward to screen right to toss an unseen object with open hand.
BOTTOM LEFT: Victory. Stand tall with a huge relieved grin, near fist raised triumphantly beside head, other fist on hip.
BOTTOM MIDDLE: Same victory but pump that fist straight up above head, keep other hand on hip and feet planted in identical position.
BOTTOM RIGHT: Normal idle like reference.
```

## Portrait

```text
Make ONE square character select portrait on chroma green. Expressive cropped bust in three-quarter view looking screen right. Huge head fills most of canvas, frame full hair/headwear with some green breathing space above and on both sides, bottom edge cuts straight across the broad upper chest. Show face, shoulders and upper chest only. No hands. Strong, witty personality. Pixel clusters, crisply stepped edges and sparse highlights like a 160x160 pixel portrait enlarged by nearest neighbour.
```

## Tuxinator expression

```text
Arrogant smirking beak and glint on shades. Show the top of the fish bandolier.
```

## McPain expression

```text
Completely exhausted glare, one impatient eyebrow cocked, lopsided scowl.
```

## Unshipped size-test backdrop

```text
Stylized concept. Generate a BACKGROUND ONLY for an offline 16:9 gameplay readability test of these pixel arcade sprites. Image 1 is the style reference for pixel density ONLY. Do not depict any characters. Low contrast dim muted cool blue-violet and dusty teal pixel art, large crisp square pixels. Front view of a quiet rooftop movie studio set at blue hour. Distant layered blocky skyline above a simple uninterrupted broad slate rooftop parapet at half height. Sparse pin lights in far windows. From 55% down to bottom, empty muted dusk blue roof with subtle horizontal course seams. Keep the entire lower two thirds plain and uncluttered for foreground players to be added later. Retro 1990s arcade scene. Straight-on orthographic composition, no perspective lines, no characters, no faces, no text, no signs, no UI, no bright lights, no ground shadows, no black outlines, no texture, no gradients. Wide landscape 16:9.
```

## Pilot notes

- The raw lineup had very little side padding. Connected silhouettes separated cleanly by flood fill. Equal-width cuts would have sliced the shoulder prop.
- The six-pose sheets came back at 1536 by 1024. Some hands and props crossed the nominal boundaries. Find empty gutters around the expected cuts and inspect all six cells before keeping a sheet.
- Both passes looked similar in the legs. Darken the distant foot on alternating steps. Align the skull using whole-pixel nudges and reuse the stable part of the face to prevent shimmer.
- A simple area average weakened the eyes, mouth and small props. Mixing a centre sample with area coverage preserved the lines. Restore lost expression pixels after reduction.
- Global swaps touched McPain's hair and Tuxinator's tongue. Restrict changes to clothing. A tiny disconnected fleck near McPain's open hand needed removal. Keep the much larger airborne tape roll in the release.
- The spare idle on the extra sheet is a scale check. Derive the breath from the main idle to keep the feet planted.


## governator

Use magenta in Shared style, Grid and Portrait for all backgrounds and margins. The design is the matching panel of the approved lineup.

### governator subject

```text
Use image 1 for style only. The ONLY subject is the exact hero from image 2: original cartoon jungle commando with a gigantic square jaw, high black flat-top, heavy brows, olive face paint stripes and toothpick. Huge tan muscles, open olive vest, scarlet politician's necktie, camo trousers, big dark boots, chunky toy rotary cannon on his shoulder. Keep the same compact body, costume, palette, facial features and head size in all poses.
```

### governator extra

```text
TOP LEFT: Filibuster special windup. Proudly puff out chest, wide stance, raise one fist to shoulder level beside chunky toy rotary cannon.
TOP MIDDLE: Filibuster release. Braced in a deep lunge roaring to the right, big cartoon shoulder cannon now pointing forward to the right beside his head. No effects or projectiles.
TOP RIGHT: Action, extend one arm forward to screen right to toss an unseen object with open hand.
BOTTOM LEFT: Victory. Stand tall, huge vote-winning grin, near fist raised triumphantly beside head, other fist on hip.
BOTTOM MIDDLE: Same victory but pump that fist straight up above head, keep other hand on hip and feet planted in identical position.
BOTTOM RIGHT: Normal idle like reference.
```

### governator expression

```text
Proud scowl, jutting jaw and toothpick, heavy angry eyebrows, bright red tie knot. Show just a bit of the toy shoulder prop.
```

## RoboChop (robochop)

Use Shared style + Idle design with the lineup alone. Use the standard sheet and portrait templates with both references. Use green throughout.

### Idle design

```text
Use image 1 for style and proportions only. Draw ONE new original full-body sprite centered in a square canvas, three-quarter view facing screen RIGHT, idle ready stance with both feet planted, entire silhouette inside frame with wide empty margins. A squat broad steel-blue cyborg karate officer. Unique chunky angular blue helmet with a small gold ridged mohawk crest, round brass ear disks and a huge glossy opaque black V-shaped visor with two expressive cyan digital eyes. Only square tan chin and stern human mouth exposed. Gold five-point police star badge on chest, segmented blue toy armour, black joint gaps, tied karate black belt with two dangling ends, heavy boots. One oversized flat steel-blue karate chopping hand raised vertically to screen right, fingers together, other fist down. Original playful toy shapes. No film robot design.
```

### Subject

```text
Use image 1 for style only. The ONLY subject is the exact hero from image 2: RoboChop, broad steel-blue cyborg officer with a ridged gold mohawk crest, round brass ear disks, black V visor with angry bright cyan eyes, exposed tan chin and stern mouth. Gold star on chest, segmented blue toy armour, tied black karate belt with gold-tipped tails, heavy boots and oversized flat karate chop hand. Keep the same compact body, costume, palette, facial features and head size in all poses.
```

### Extra

```text
TOP LEFT: Board Breaker windup. Stand wide and lean back, raise the large flat chopping hand high above the head with straight fingers together.
TOP MIDDLE: Board Breaker release. Powerful deep lunge to screen right chopping down with a long flat hand, arm outstretched at waist level, fingertips far right.
TOP RIGHT: Action, extend one arm forward to screen right to toss an unseen object with open hand.
BOTTOM LEFT: Victory. Stand stiff at attention, boots planted apart. One flat hand saluting at temple, other fist on hip. Stern military frown.
BOTTOM MIDDLE: Same victory but swing saluting hand up diagonally above the head, other fist stays on hip, both feet planted in identical position. Proud grin.
BOTTOM RIGHT: Normal idle like reference.
```

### Expression

```text
Deadpan official frown, two fierce glowing cyan eyes framed in black. Include the whole gold crest.
```

## riley generation blocks

Use Shared style + Idle with the lineup alone. Use both references and the pilot order for all other blocks. 

### riley Idle

```text
Use image 1 for style and proportions ONLY. Square canvas. Draw exactly ONE new full-body sprite centered in generous empty space. Match the squat chunky proportions and pixel size of a single character from the reference. Facing screen RIGHT in three-quarter side view, idle, determined ready stance, fists down and both boots planted. Entire figure including prop inside frame.
Ripsaw Riley, original space mechanic woman with a broad unimpressed face, warm tan skin, big white cartoon eyes, short dark brown curls, silver welding goggles with bright blue lenses pushed up on her head, black grease streak on cheek. Vivid orange and grey space jumpsuit with rolled sleeves, chunky dark work boots, tool belt. Her RIGHT arm (near arm on viewer left) wears a single massive industrial yellow hydraulic loader gauntlet with a steel piston and a blocky yellow mechanical fist. Other hand a simple dark glove.
```

### riley Subject

```text
Use image 1 for style only. The ONLY subject is the exact hero from image 2: Riley, gruff woman space mechanic with short dark curls, blue welding goggles on head, two black grease streaks on cheek, silver hoop earring, rolled grey sleeves on orange jumpsuit, belt full of tools, dark boots, ONE huge yellow hydraulic loader gauntlet with a steel piston on her near right arm, other hand a small dark glove. Keep the same compact body, costume, palette, facial features and head size in all poses.
```

### riley Extra

```text
TOP LEFT: Blowtorch windup. Brace low, holding a stubby silver welding torch with a blue canister upright in the small dark glove, yellow fist planted low.
TOP MIDDLE: Blowtorch release. Lunge, fully extend that torch horizontally to screen right with one short bright blue triangular flame touching its nozzle. Yellow fist drawn back.
TOP RIGHT: Action, extend one arm forward to screen right to toss an unseen object with open hand.
BOTTOM LEFT: Victory. Tough smirk, raise huge yellow mechanical fist beside head, small dark glove on hip.
BOTTOM MIDDLE: Same victory but lift the yellow fist high overhead in a single powerful pump, small glove on hip, keep feet planted in identical position.
BOTTOM RIGHT: Normal idle like reference.
```

### riley Expression

```text
Gruff unimpressed glare, one skeptical brow lifted, tight crooked frown. Show the top of the yellow shoulder plate.
```

## bride

Use the green backdrop throughout. The design is the matching panel of the approved lineup.

### bride subject

```text
Use image 1 for style only. The ONLY subject is the exact hero from image 2: Runaway Bride, feisty athletic adult woman, big expressive eyes with streaked mascara, fierce toothy grin, messy dark brown bun with white flowers, torn white veil trailing left, gold hoop earrings, torn knee-length white wedding dress, hand wraps, chunky red boots. Thorny red rose bouquet and small gold candelabra in idle, tuck roses into belt and leave hands free for action. Keep the same compact body, costume, palette, facial features and head size in all poses.
```

### bride extra

```text
TOP LEFT: Bouquet Toss windup. Lean back, lifting a big thorny bouquet of red roses high behind head ready to fling it.
TOP MIDDLE: Bouquet Toss release. Lunge forward, throw the bouquet to the right, red roses just leaving her fingertips. No effects.
TOP RIGHT: Action, extend one arm forward to screen right to toss an unseen object with open hand.
BOTTOM LEFT: Victory. Stand tall, huge fierce grin, raise the golden three-candle candelabra beside head as a trophy, other hand on hip.
BOTTOM MIDDLE: Same victory but thrust that candelabra triumphantly higher above head, keep other hand on hip and feet planted in identical position.
BOTTOM RIGHT: Normal idle like reference.
```

### bride expression

```text
Furious arched brow, black mascara trails and an unhinged, toothy triumphant grin. Show torn white veil and gold hoop earring.
```

## bones generation blocks

Use Shared style + Idle with the lineup alone. Use both references and the pilot order for all other blocks. 

### bones Idle

```text
Use image 1 for style and proportions ONLY. Square canvas. Draw exactly ONE new full-body sprite centered in generous empty space. Match the squat chunky proportions and pixel size of a single character from the reference. Facing screen RIGHT in three-quarter side view, idle, determined ready stance, fists down and both boots planted. Entire figure including prop inside frame.
Montana Bones, friendly funny cartoon skeleton archaeologist professor. Big bone-white skull with black orbits and bright little pupils behind round black-rimmed spectacles. Open jaw in a toothy delighted grin. Broad brown fedora with dark chocolate band. Khaki safari shirt with rolled sleeves, big bright red neckerchief, brown leather cross-body satchel at hip, short khaki trousers, chunky brown explorer boots. Bony fist holds a tightly coiled dark leather bullwhip beside his hip. Cheerful, expressive, never spooky.
```

### bones Subject

```text
Use image 1 for style only. The ONLY subject is the exact hero from image 2: Montana Bones, cheerful cartoon skeleton professor wearing broad brown fedora with dark band, round black glasses on a white skull, wide open toothy grin, rolled khaki shirt, bright red neckerchief, leather cross-body satchel, khaki shorts and brown boots. Compact coiled brown bullwhip carried in far hand or clipped to belt when hands busy. Keep the same compact body, costume, palette, facial features and head size in all poses.
```

### bones Extra

```text
TOP LEFT: Whip Crack windup. Lean way back, hold the coiled whip high behind head, other arm extended for balance.
TOP MIDDLE: Whip Crack release! Lunge forward, wrist extended to right, short thick curling brown whip uncoils sharply to the right in a bold sideways S. Keep whole tip inside this cell, clear gaps. No effects.
TOP RIGHT: Action, extend one arm forward to screen right to toss an unseen object with open hand.
BOTTOM LEFT: Victory. Delighted professor, near index finger lifted beside glasses in a lecturing pose. Far hand on hip.
BOTTOM MIDDLE: Same victory but raise that index finger high above hat as he grins with eyes closed in delight, keep feet planted in identical position.
BOTTOM RIGHT: Normal idle like reference.
```

### bones Expression

```text
Elated scholarly grin, raised brow, slightly skewed spectacles. Show a big red scarf knot.
```

## Ian the Barber-ian (ian)

Use Shared style + Idle design with the lineup alone. Use the standard sheet and portrait templates with both references. Use green throughout.

### Idle design

```text
Use image 1 for style and proportions only. Draw ONE new original full-body sprite centered in a square canvas, three-quarter view facing screen RIGHT, idle ready stance with both feet planted, entire silhouette inside frame with wide empty margins. A giant warm proud barbarian hairdresser with HUGE flowing flame-orange ginger hair, thick eyebrows and a single braided ginger beard, cheeky confident toothy grin. Enormous bare biceps, short fur brown kilt, leather boots, white comb tucked in the belt. Short broad barber cape striped bright cobalt blue, white and red billowing left. Holds one comically big pair of silver barber scissors with two round red handles and gold pivot in both hands beside his body to screen right, tips upward no higher than his head. Keep face and beard clear, small chunky silhouette.
```

### Subject

```text
Use image 1 for style only. The ONLY subject is the exact hero from image 2: Ian the Barber-ian, giant proud barbarian hairdresser with flowing flame-orange ginger hair, thick eyebrows, braided ginger beard, toothy grin. Enormous bare biceps, studded cuffs, brown fur kilt, leather boots, white comb in belt and short red white and cobalt blue striped barber cape trailing left. One big pair of silver barber scissors with two red loops and gold pivot in idle and signature poses, stowed out of sight when both hands are busy. Keep the same compact body, costume, palette, facial features and head size in all poses.
```

### Extra

```text
TOP LEFT: The Big Snip windup. Proud grin, brace the giant scissors with both hands, open blades wide like a V in front of chest.
TOP MIDDLE: The Big Snip release, lunge forward in a low stance, giant scissors now snapped closed held with both hands straight out pointing right at waist level. No effects.
TOP RIGHT: Action, extend one arm forward to screen right to toss an unseen object with open hand.
BOTTOM LEFT: Victory. Stand tall with a huge proud grin, near fist holding a white barber comb next to head ready to groom his hair, far fist on hip.
BOTTOM MIDDLE: Same victory but lift comb high overhead like a trophy and laugh heartily, keep other hand on hip and feet planted in identical position.
BOTTOM RIGHT: Normal idle like reference.
```

### Expression

```text
Warm proud toothy grin with one brow up. Show the top of the ginger beard braid and striped barber cape. No scissors in portrait.
```

## deadfool

The idle is panel four of the approved lineup. The three green sheets came from the earlier run. Their original prompts were unavailable. Move and Fight follow the pilot order. Extra shows a rubber chicken windup and throw, an open-hand toss, two thumbs-up victories with a wink on the second, and idle. The portrait uses Shared style + subject + Portrait + expression with both references.

### deadfool subject

```text
Use image 1 for style only. The ONLY subject is the exact hero from image 2: DeadFool, slim masked jester in a split purple and teal diamond harlequin suit, twin-point purple and teal hood with gold bells, white mask with huge cartoon eyes, teal brows, doodled toothy grin and cheek stitch, white ruff, purple gloves, belt pouches of confetti, yellow rubber chicken in idle. Keep the same compact body, costume, palette, facial features and head size in all poses.
```

### deadfool expression

```text
A wicked knowing sidelong glance to screen right, one teal eyebrow much higher than the other, ridiculously wide toothy grin with a doodled stitch on the cheek. Include both bells and white ruffled collar. No chicken.
```

## ohno

The earlier run supplied the idle reference. Use the pilot sequence with both references for pose sheets and portrait. Replace “chroma green” with “chroma magenta”, “#00ff00” with “#ff00ff”, “empty green margins” with “empty magenta margins” and “some green breathing” with “some magenta breathing”.

### ohno Subject

```text
Use image 1 for style only. The ONLY subject is the exact hero from image 2: Agent Double-Oh-No, lanky cartoon spy with slick dark hair and single curled cowlick, raised brow, thin curled moustache, pointy chin and crooked grin. White dinner jacket, black bow tie, gold buttons, black trousers, shiny black shoes. Only in idle carry a spilling cocktail with green olive and a folded olive-green umbrella with golden hook. Hands empty in movement and fight poses. Keep the same compact body, costume, palette, facial features and head size in all poses.
```

### ohno Extra

```text
TOP LEFT: Umbrella spin windup. Twist left, folded olive-green umbrella with gold curved handle raised behind shoulder, eyes right.
TOP MIDDLE: Spin release! Lean forward and snap the green umbrella open, a bold domed canopy facing right on a short horizontal shaft held in both hands. Keep face clear and canopy inside cell.
TOP RIGHT: Action, extend one arm forward to screen right to toss an unseen object with open hand.
BOTTOM LEFT: Victory. Stand tall, near fist on hip, far hand holding cocktail glass in a suave toast at chin height.
BOTTOM MIDDLE: Same victory but lift cocktail high and spill a curl of orange juice with an embarrassed grin, keep other hand on hip and feet planted in identical position.
BOTTOM RIGHT: Normal idle like reference.
```

### ohno Expression

```text
Absurdly smug toothy grin with a raised eyebrow, cowlick and curled moustache. Show bow tie. No props.
```

## Shhnobi (shhnobi)

Use the existing Shhnobi design from the earlier run. Its original idle prompt was unavailable. Use both references with the standard sheet and bust templates. Use green throughout.

### shhnobi subject

```text
Use image 1 for style only. The ONLY subject is the exact hero from image 2: Shhnobi, fierce librarian ninja woman. Dark hair bun pinned with two yellow pencils, indigo headband tails streaming left, tiny round black reading glasses low on nose, angry eyes, indigo mask always covers nose and mouth. Pale grey cardigan over indigo gi, purple sash, fingerless gloves, gold stud. Giant red hardcover with gold corners tucked under near arm or stowed behind her when hands busy. Keep the same compact body, costume, palette, facial features and head size in all poses.
```

### shhnobi extra

```text
TOP LEFT: Bookmarks windup. Stand wide and lean back, fan three chunky golden paper bookmarks in one raised hand behind head, red book held to chest.
TOP MIDDLE: Bookmarks release. Lunge to screen right, arm flung straight out with three golden paper slips just leaving fingertips. Red book under other arm.
TOP RIGHT: Action, extend one arm forward to screen right to toss an unseen object with open hand.
BOTTOM LEFT: Victory. Stand tall, shushing finger pressed to mask with fierce glare, clutch big red book at hip.
BOTTOM MIDDLE: Same victory but lift red book high above head like trophy, eyes closed, keep finger pressed to mask and feet planted in identical position.
BOTTOM RIGHT: Normal idle like reference.
```

### shhnobi expression

```text
Severe, suspicious librarian glare over the tops of small round glasses. Mask on. Include both pencils and entire hair bun.
```

## wolfgang

Use Shared style + Idle with the lineup alone. Use both references with the pilot Grid + Move, Fight or Extra for sheets and Portrait + Expression for the bust. Green throughout.

### wolfgang idle

```text
Use image 1 for style and proportions ONLY. Square canvas. Draw exactly ONE new original full-body sprite centered in generous empty green space. Match the squat chunky proportions and pixel size of a single character from the reference. Facing screen RIGHT in three-quarter side view, idle, determined ready stance, both feet planted. Entire figure including prop inside frame.
Lone Wolfgang, a burly theatrical orchestra commando. Towering curls of a powdered WHITE classical composer wig, tied around forehead with a bright red headband. Bushy dark eyebrows and a proud curled black moustache, grand smug smile, warm tan skin. Open deep burgundy brocade tailcoat with broad gold trim over muscular bare chest, short sleeves, gold cuffs, brown and olive camo trousers, chunky black boots. Quiver of two violin bows peeking over back shoulder. At his far side a whimsical toy violin crossbow, a tiny glossy orange-brown violin with a gold curved bow across it, held upright like an instrument, near fist down. Keep chest and face clear. Strong simple pixel clusters.
```

### wolfgang subject

```text
Use image 1 for style only. The ONLY subject is the exact hero from image 2: Lone Wolfgang, burly orchestral commando, huge powdered white curled wig, red headband with twin tails, thick black curled moustache, tan face, toothy grin. Open burgundy coat with bold gold trim, bare chest, gold cuffs, brown camo trousers, black boots and violin bows in quiver. Orange violin crossbow toy in idle and signature special only, stowed out of sight when hands busy. Keep the same compact body, costume, palette, facial features and head size in all poses.
```

### wolfgang extra

```text
TOP LEFT: Explosive Sonata windup. Arch back theatrically, lift the orange toy violin crossbow from reference upright in front of chest like a soloist, proud grin.
TOP MIDDLE: Explosive Sonata release. Wide low lunge, present the orange toy violin crossbow horizontally to the right in both hands with a big operatic shout. No effects.
TOP RIGHT: Action, extend one arm forward to screen right to toss an unseen object with open hand.
BOTTOM LEFT: Victory. Grand conductor, stand tall smiling, near fist holding a slender white baton beside head, far fist on hip.
BOTTOM MIDDLE: Same victory but thrust baton diagonally into the air in a grand flourish, eyes closed, mouth open singing. Keep other hand on hip and feet planted in identical position.
BOTTOM RIGHT: Normal idle like reference.
```

### wolfgang expression

```text
A theatrical, self-satisfied toothy grin below a huge curled black moustache, one heavy eyebrow raised. Show full white curls, red headband knot and gold trimmed burgundy collar.
```

### wolfgang move retry suffix

```text
The two PASSING sprites must be very different. Top middle has a planted near leg and a far boot folded up behind, near fist behind the hip. Bottom left has the near thigh lifted in front, knee high, big foreshortened near boot in front of body, far leg planted and near fist by chin. Preserve his big curly moustache in every cell.
```

## maxine

Shared style + Idle uses only the lineup. Use the pilot sequence with both references for pose sheets and portrait. Keep the green backdrop.

### maxine Idle

```text
Use image 1 for style and proportions ONLY. Square canvas. Draw exactly ONE new full-body sprite centered in generous empty space. Match the squat chunky proportions and pixel size of a single character from the reference. Facing screen RIGHT in three-quarter side view, idle, determined ready stance, both feet planted. Entire figure including prop inside frame.
Mad Maxine, a tough laughing adult woman wasteland mechanic. Tall swept-back flame red mohawk with shaved sides, big brass goggles with sky blue lenses on her forehead, freckles, confident toothy grin. One big rust red football shoulder pad with short silver spikes on the near shoulder. Sleeveless black leather vest, red belt and red fingerless gloves, chunky tyre-tread armour, black work boot and one shiny steel exhaust-pipe prosthetic lower leg with mechanical foot. Far hand grips an oversized silver open-ended wrench pointing up, beside her. Near fist clenched at hip. Bold simple shapes.
```

### maxine Subject

```text
Use image 1 for style only. The ONLY subject is the exact hero from image 2: Mad Maxine, grinning tough freckled adult mechanic, swept flame-red mohawk, shaved sides, brass goggles with sky-blue lenses on forehead, hoop earring. Single spiked rust-red shoulder pad on near arm, black vest, cream tank, red fingerless gloves and belt. Near leg is a bulky black tyre-tread boot, far leg is ALWAYS a silver vented metal prosthetic with silver foot. One big silver wrench only in idle and signature poses, stowed out of sight when hands busy. Keep the same compact body, costume, palette, facial features and head size in all poses.
```

### maxine Move

```text
The first FOUR form a side-scrolling sprint cycle. Same forward lean at waist, same head position. Alternate which arm and foot are in front! Show feet well separated from body.
TOP LEFT: Run contact A. Great long split stride, near leg straight forward heel touching ground at right, far foot kicked back left. Near fist swung BACK behind body, far fist pumped forward.
TOP MIDDLE: Passing A. Short compressed running step, near foot planted under hips, far knee lifted forward, near fist beside waist.
TOP RIGHT: Run contact B. Opposite limbs to first pose! Great long split stride, near leg thrown BACK to left and far heel stretched forward to right. Large near fist pumped FORWARD crossing chest, far arm behind.
BOTTOM LEFT: Passing B. Short compressed running step, far foot planted under hips, near knee lifted high and forward, near arm bent elbow by waist.
BOTTOM MIDDLE: Normal standing IDLE, copy image 2 precisely.
BOTTOM RIGHT: Jump rising, both fists high overhead, knees tucked up.
IMPORTANT: first two sprites black boot planted, silver leg moving. Top right silver foot forward black boot back. Bottom left silver foot planted and black knee up.
```

### maxine Extra

```text
TOP LEFT: Tyre Iron Tornado windup. Torso twisted, both hands grip giant silver wrench cocked back behind shoulder. Eyes right.
TOP MIDDLE: Release. Wide stance, swinging the big silver wrench across her body, both arms extended to right holding wrench horizontally. Clear gaps, no effects.
TOP RIGHT: Action, extend one arm forward to screen right to toss an unseen object with open hand.
BOTTOM LEFT: Victory. Stand tall laughing, one fist on hip, far hand grips silver wrench held upright next to cheek.
BOTTOM MIDDLE: Same victory but raise wrench triumphantly overhead, mouth wide with laughter, keep other hand on hip and feet planted in identical position.
BOTTOM RIGHT: Normal idle like reference.
```

### maxine Expression

```text
Reckless laughing grin, bold freckles and cocked brow. Show spiked red shoulder pad. No wrench.
```

## Gran Hellsing (gran)

Use Shared style + Idle with the lineup alone. Use both references with the standard sheet and bust templates. Use green throughout.

### gran idle

```text
Use image 1 for style and proportions only. Draw ONE new original full-body sprite centered in a square canvas, three-quarter view facing screen RIGHT, idle ready stance with both feet planted, entire silhouette inside frame with wide empty margins. Gran Hellsing, a tiny compact elderly grandma with a huge head, high round silver grey bun, round black-rimmed spectacles, sweet open smile, rosy cheeks, kind crinkled eyes with one mischievous brow raised. Bright purple dress, pink shawl with a few big cream flowers, chunky necklace of three cream garlic bulbs, fluffy cream slippers. Her near hand carries a comically huge cherry-red handbag with a brass clasp and two ivory knitting needles poking out, other hand on hip. Keep big feet and face clearly visible. Very short legs, funny round silhouette.
```

### gran subject

```text
Use image 1 for style only. The ONLY subject is the exact hero from image 2: Gran Hellsing, tiny elderly granny with huge silver-grey bun, round black glasses, rosy cheeks, sweet mischievous smile, pearl studs. Purple dress, bright pink shawl with cream daisies, garlic necklace, fluffy cream slippers. Big red handbag with brass clasp and two ivory knitting needles in the far hand at idle, stowed behind when hands busy. Keep the same compact body, costume, palette, facial features and head size in all poses.
```

### gran extra

```text
TOP LEFT: Garlic Bomb windup. Stand wide and lean back holding one enormous cream garlic bulb above shoulder ready to fling. Sweet smile.
TOP MIDDLE: Garlic Bomb release. Suddenly fierce! Lunge forward, throw the giant garlic bulb toward the right, bulb just leaving the fingertips.
TOP RIGHT: Action, extend one arm forward to screen right to toss an unseen object with open hand.
BOTTOM LEFT: Victory. Stand tall, laughing sweetly with one hand on hip and red handbag raised beside head like a trophy.
BOTTOM MIDDLE: Same victory but pump handbag higher overhead and wink, keep other hand on hip and feet planted in identical position.
BOTTOM RIGHT: Normal idle like reference.
```

### gran expression

```text
Sweet grandma smile, one raised eyebrow and a menacing glint in her eye. Show her pearl stud and pink floral shawl, include the whole bun.
```

## wuhoo

Use Shared style + Idle with the lineup alone. Use both references with the pilot Grid + Move, Fight or Extra for sheets and Portrait + Expression for the bust. Green throughout.

### wuhoo idle

```text
Use image 1 for style and proportions ONLY. Square canvas. Draw exactly ONE new original full-body sprite centered in generous empty green space. Match the squat chunky proportions and pixel size of a single character from the reference. Facing screen RIGHT in three-quarter side view, idle, determined ready stance, both feet planted. Entire figure including prop inside frame.
Master Wu-Hoo, a tiny cheerful elderly martial arts teacher with an enormous round bald head, warm peach skin, big round nose, giant thick white upturned eyebrows, twinkling black eyes and a huge laughing smile. Long flowing snow-white pointed beard swoops down and toward the left. Tiny blue party cone hat with gold stripes and a pink pom-pom tilted back. Bright tangerine orange wrap robe with wide short sleeves, dark red sash, chunky dark wooden prayer beads around neck, short dark trousers and brown sandals with bare toes. One big fist at hip, other palm raised in a joyful kung fu stance. Compact and sturdy, very large friendly face, tiny legs, bold simple shapes.
```

### wuhoo subject

```text
Use image 1 for style only. The ONLY subject is the exact hero from image 2: Master Wu-Hoo, tiny cheerful elderly martial arts teacher. Huge bald peach head, round nose, giant white eyebrows, joyful laugh, white moustache, long flowing white beard flying to left, tilted tiny blue and yellow party cone with pink pom-pom. Orange robe with yellow trim, red sash, brown prayer beads, dark trousers and open sandals. Keep the same compact body, costume, palette, facial features and head size in all poses.
```

### wuhoo extra

```text
TOP LEFT: Chi-Yah! Windup. Sink into a low wide horse stance, turned slightly toward viewer, both hands cupped together at left hip gathering power, focused stare to right.
TOP MIDDLE: Chi-Yah! Release. Deep forward lunge, both arms thrust out to the RIGHT with two vertical open palms together, beard streams left, mouth wide in a gleeful shout. No effects or energy ball.
TOP RIGHT: Action, extend one arm forward to screen right to toss an unseen object with open hand.
BOTTOM LEFT: Victory. Stand tall laughing, both fists raised to cheek level, elbows out, feet planted apart.
BOTTOM MIDDLE: Same victory but both fists pumped high into air, squeeze eyes shut with laughter. Feet planted in identical position.
BOTTOM RIGHT: Normal idle like reference.
```

### wuhoo expression

```text
A huge exuberant open smile, twinkling eyes, and white eyebrows raised with delight. Include entire striped party hat, billowing white beard and top of the beads.
```

### wuhoo move suffix

```text
The two PASSING sprites must be very different. Top middle has a planted near leg and a far sandalled foot folded up behind, near fist behind the hip. Bottom left has the near thigh lifted in front, knee high, big foreshortened near sandalled foot in front of body, far leg planted and near fist by chin.
```

## juan

Shared style + Idle uses only the lineup. Use the pilot sequence with both references for pose sheets and portrait. Replace “chroma green” with “chroma magenta”, “#00ff00” with “#ff00ff”, “empty green margins” with “empty magenta margins” and “some green breathing” with “some magenta breathing”.

### juan Idle

```text
Use image 1 for style and proportions ONLY. Square canvas. Draw exactly ONE new full-body sprite centered in generous empty space. Match the squat chunky proportions and pixel size of a single character from the reference. Facing screen RIGHT in three-quarter side view, idle, determined ready stance, both feet planted. Entire figure including prop inside frame.
The Chosen Juan, slim, serene adult hacker magician with warm brown skin, small oval black sunglasses with icy glint, neat black moustache, calm half smile, short black hair. Flat wide-brim black hat with bright woven red and gold striped hatband. Long black coat flaring left with bright striped red gold and turquoise serape lining, chunky black boots. Brilliant emerald green scarf trailing left with simple mint square pixel pattern. One bright green solid pixel cube hovering just above open far palm to screen right, dark outline, no glow spill. Near fist down. No letters or symbols.
```

### juan Subject

```text
Use image 1 for style only. The ONLY subject is the exact hero from image 2: The Chosen Juan, serene slim hacker magician, warm brown skin, small oval black sunglasses with icy glint, neat black moustache, calm smile. Wide-brim flat black hat, red and gold striped band. Long flared black coat with gold piping and red gold turquoise striped serape lining. Green scarf with square mint dots streams to left. Bright green pixel cube floating above palm in idle and signature poses ONLY. Keep the same compact body, costume, palette, facial features and head size in all poses. Keep hat on at all times.
```

### juan Extra

```text
TOP LEFT: Glitch Shot windup. Crouch back and charge one chunky green pixel cube between two cupped hands near chest.
TOP MIDDLE: Release. Lunge, both palms thrust forward toward screen right, green pixel cube just leaving fingertips at right. No effects.
TOP RIGHT: Action, extend one arm forward to screen right to toss an unseen object with open hand.
BOTTOM LEFT: Victory. Stand tall with a tiny knowing smile, near hand on hip and far index finger touching brim of hat in a salute.
BOTTOM MIDDLE: Same victory but lift far hand high above brim, a bright green cube balancing on that index finger. Other hand on hip, feet planted in identical position.
BOTTOM RIGHT: Normal idle like reference.
```

### juan Expression

```text
Mysterious confident little smile beneath curled moustache, a glint across the shades. Show the green scarf and full hat. No cube.
```

## The Creditor (creditor)

Use Shared style + Idle with the lineup alone. Use both references with the standard sheet and bust templates. Replace green with magenta and #00ff00 with #ff00ff throughout the templates.

### creditor idle

```text
Use image 1 for style and proportions only. Draw ONE new original full-body sprite centered in a square canvas, three-quarter view facing screen RIGHT, idle ready stance with both feet planted, entire silhouette inside frame with wide empty margins. The Creditor, an original cold corporate alien debt collector, the taller end of squat 2.5 head toys. Broad smooth sea-teal pear-shaped head, dark teal mottled spots on temples, two big narrowed gold eyes, disapproving mouth with FOUR short ivory tusks, two up and two down. Three thick smooth teal tentacles tied back together into one high curling ponytail with a brass band. NO helmet, NO mask. Grey business suit with graphite diamond mesh sleeves, white collar and bright red business tie. Silver wrist calculator with yellow keys. Near fist carries big boxy black briefcase with brass latches at his side. Other hand clenched. Chunky black dress shoes. Original funny office villain, no film creature design.
```

### creditor subject

```text
Use image 1 for style only. The ONLY subject is the exact hero from image 2: The Creditor, cold corporate alien with teal spotted skin, big scowling golden eyes, four ivory tusks and high tentacle ponytail tied in a gold band. Grey business suit, mesh sleeves, white collar, bright red tie, chunky black shoes, silver wrist calculator. Boxy black briefcase with brass latches carried above knee height in idle, stowed behind when hands busy. Keep the same compact body, costume, palette, facial features and head size in all poses.
```

### creditor extra

```text
TOP LEFT: Stapler Cannon windup. Brace low, tap wrist calculator, a chunky bright red office stapler with a silver base flips up above the far shoulder.
TOP MIDDLE: Stapler Cannon release. Stomp forward, lean into the shot as the oversized red office stapler on the far shoulder snaps shut pointing right. No projectile or effects.
TOP RIGHT: Action, extend one arm forward to screen right to toss an unseen object with open hand.
BOTTOM LEFT: Victory. Stand tall with a self-satisfied smirk raising the black briefcase next to his head, other hand on hip.
BOTTOM MIDDLE: Same victory but lift briefcase high above head and show a big greedy grin, keep other hand on hip and feet planted in identical position.
BOTTOM RIGHT: Normal idle like reference.
```

### creditor expression

```text
Cold impatient glare and deep frown, all four tusks showing. Include flowing ponytail and big red tie knot.
```

## germinator

Use Shared style + Idle with the lineup alone. Use both references with the pilot Grid + Move, Fight or Extra for sheets and Portrait + Expression for the bust. Green throughout.

### germinator idle

```text
Use image 1 for style and proportions ONLY. Square canvas. Draw exactly ONE new original full-body sprite centered in generous empty green space. Match the squat chunky proportions and pixel size of a single character from the reference. Facing screen RIGHT in three-quarter side view, idle, determined ready stance, both feet planted. Entire figure including prop inside frame.
The Germinator, a friendly funny chrome robot skeleton janitor. A big rounded silver robot skull with ONE huge luminous teal camera eye centered in a dark round socket, raised expressive metal eyebrow, round bolts at temples. Lower face plate shaped like a pleated pale blue surgical mask with a curved smile seam. Bright sunshine yellow puffy hazmat jacket with black zipper and folded hood, big teal rubber glove on the near hand, exposed short silver mechanical shin bones with black joints and huge steel boots. Far forearm is a chunky white household spray bottle with a teal trigger top pointing screen right. Short mop strapped diagonally across back with a tuft of white mop strings sticking up just behind left shoulder. Cute polite toy mascot with a clear simple silhouette. No scary details.
```

### germinator subject

```text
Use image 1 for style only. The ONLY subject is the exact hero from image 2: The Germinator, friendly chrome robot skeleton janitor. Rounded silver head, ONE huge bright teal camera eye with white glint and metal eyebrow, blue pleated surgical mask with a smile line. Puffy yellow hazmat jacket with brown diagonal strap, teal rubber gloves, short silver jointed shins, heavy grey steel boots. Keep the white mop strapped behind left shoulder. White and teal spray bottle in far glove in idle and signature special, stowed out of sight when hands busy. Keep the same compact body, costume, palette, facial features and head size in all poses.
```

### germinator extra

```text
TOP LEFT: Sanitizer Spray windup. Stand wide and lean back, hold the white and teal trigger spray bottle high upright next to cheek on screen right, other glove supports the bottle.
TOP MIDDLE: Sanitizer Spray release. Lunge forward, extend bottle arm far out to screen right holding white bottle upright with teal spray nozzle pointing to the right, other fist pulled back. No liquid or effects.
TOP RIGHT: Action, extend one arm forward to screen right to toss an unseen object with open hand.
BOTTOM LEFT: Victory. Stand tall, present a big polite thumbs-up with near teal glove beside head, other hand on hip.
BOTTOM MIDDLE: Same victory but lift that thumbs-up higher and close single eye into a happy upward curved teal arc in its black socket. Keep other hand on hip and feet planted in identical position.
BOTTOM RIGHT: Normal idle like reference.
```

### germinator expression

```text
A very polite curved smile across the surgical mask, huge single friendly teal eye with a crisp square white glint. Show yellow jacket collar and top of mop. No bottle.
```

### germinator move suffix

```text
The two PASSING sprites must be very different. Top middle has a planted near leg and a far boot folded up behind, near fist behind the hip. Bottom left has the near thigh lifted in front, knee high, big foreshortened near boot in front of body, far leg planted and near fist by chin.
```

## yeti

Shared style + Idle uses only the lineup. Use the pilot sequence with both references for pose sheets and portrait. Keep the green backdrop.

### yeti Idle

```text
Use image 1 for style and proportions ONLY. Square canvas. Draw exactly ONE new full-body sprite centered in generous empty space. Match the squat chunky proportions and pixel size of a single character from the reference. Facing screen RIGHT in three-quarter side view, idle, determined ready stance, both feet planted. Entire figure including prop inside frame.
Baba Yeti, an enormous barrel-chested white-furred cartoon yeti squeezed into a tight black business suit with torn short sleeves, thin black tie, white shirt, tiny golden puppy face pin on lapel and small black dress shoes. Large shaggy white head crest, broad furry white cheeks and chin, blue-grey face with flat wide dark nose, thick white eyebrows, piercing ice blue eyes and two tiny white lower fangs. Quiet deadpan scowl. Enormous blue-grey fists, white furry forearms. Holds one giant chunky yellow school pencil with pink eraser upright at his side like a walking stick, tip down. Very muscular but compact, silhouette about as wide as tall. No other props.
```

### yeti Subject

```text
Use image 1 for style only. The ONLY subject is the exact hero from image 2: Baba Yeti, enormous stocky white shaggy yeti, white brows and beard, blue-grey face and fists, piercing ice blue eyes and two small white lower fangs. Tight black business suit with torn short sleeves, white shirt, black tie, golden puppy pin on lapel and small black dress shoes. Giant chunky yellow pencil with pink eraser only in idle and victory, stowed out of sight when hands busy. Keep the same compact body, costume, palette, facial features and head size in all poses. Keep wide bodies entirely inside each cell with clear green gaps.
```

### yeti Extra

```text
TOP LEFT: Snowball Contract windup. Lean back, lifting one big round icy white snowball in near hand beside head, glaring towards right.
TOP MIDDLE: Release. Lunge, heaving the snowball to the right, one round snowball just leaving outstretched fingertips. Entire snowball inside cell. No effects.
TOP RIGHT: Action, extend one arm forward to screen right to toss an unseen object with open hand.
BOTTOM LEFT: Victory. Stand tall deadpan, near fist on hip, far hand holding giant yellow pencil upright like a trophy.
BOTTOM MIDDLE: Same victory but lift pencil straight up in salute and give a very slight smile, keep other hand on hip and feet planted in identical position.
BOTTOM RIGHT: Normal idle like reference.
```

### yeti Expression

```text
Very serious icy deadpan stare, one eyebrow slightly raised. Show golden puppy pin on black lapel. No pencil.
```

## Major Malfunction (major)

Use Shared style + Idle with the lineup alone. Use both references with the standard sheet and bust templates. Replace green with magenta and #00ff00 with #ff00ff throughout the templates.

### major idle

```text
Use image 1 for style and proportions only. Draw ONE new original full-body sprite centered in a square canvas, three-quarter view facing screen RIGHT, idle ready stance with both feet planted, entire silhouette inside frame with wide empty margins. Major Malfunction, a stocky powerfully built woman drill sergeant. Deep warm brown skin, square jaw, dark cropped hair, one eye wide and the other twitching, stern tooth-baring snarl. Wide brim olive campaign hat with dark band and brass diamond pin, olive uniform with rolled sleeves, chunky medals, brass whistle on a cord, belt and heavy black boots. Her LEFT arm (on viewer RIGHT) is a single massive silver-grey segmented robot arm with huge square fist, red circular warning light and tiny yellow spark on elbow. Her RIGHT arm (viewer LEFT) is muscular bare brown flesh with a small black fingerless glove. Keep both arms clearly visible. No weapons.
```

### major subject

```text
Use image 1 for style only. The ONLY subject is the exact hero from image 2: Major Malfunction, stocky woman drill sergeant with warm brown skin, square jaw, one wide eye and one twitching eye, gritted teeth, cheek scar, gold stud. Broad brim olive campaign hat, olive uniform with medals, brass whistle on cord, black boots. ONLY her far LEFT arm (viewer RIGHT) is a massive segmented silver robot arm with red elbow lamp, used for the big punch. Her near RIGHT arm is always muscular bare brown flesh with a black fingerless glove. Keep the same compact body, costume, palette, facial features and head size in all poses.
```

### major extra

```text
TOP LEFT: Give Me Twenty! Windup. Lean back, chest puffed way out taking a huge breath, brass whistle between lips on its cord. BOTH FISTS DOWN at hips, small black glove to screen LEFT, big silver robot fist with red elbow lamp to screen RIGHT.
TOP MIDDLE: Release. Lunge forward, cheeks puffed blowing the whistle at her lips, point emphatically to the right with fully extended silver robot arm. No effects.
TOP RIGHT: Action, extend one arm forward to screen right to toss an unseen object with open hand.
BOTTOM LEFT: Victory. Stand tall at attention, sharp salute with black glove at hat brim, robot fist on hip. Stern frown.
BOTTOM MIDDLE: Same victory but lift robot fist high overhead in triumph, grin with teeth, keep black glove saluting and both boots planted in identical position.
BOTTOM RIGHT: Normal idle like reference.
```

### major expression

```text
One bulging furious eye, one twitching eye squeezed shut, cheek scar and teeth bared in a drill sergeant snarl. Include whole campaign hat, gold stud and top of silver shoulder.
```

## Combat sheet (any hero)

The optional fourth six-pose sheet for Action Arena v2. It has the same layout as Move, Fight and Extra, so it goes through the same pipeline. Save the untouched PNG as `art_src/raw/characters/<id>_combat.png`. The pipeline picks it up by that name (no spec change) and adds six frames to the hero atlas in this cell order: `crouch_0`, `low_0`, `kick_0`, `kick_1`, `uppercut_0`, `throw_0`.

Attach `art_src/style/style_ref.png` first and `art_src/style/<id>.png` second. Join Shared style + the hero's own `subject` block + Grid + the block below, with one newline between blocks and no headings. Keep the hero's chroma key (magenta for green clothing: replace the chroma phrase as in the other templates). Same standing scale as the other sheets: figure standing height 360 pixels in the 1536 by 1024 canvas, so the crouch is shorter and the kicks are wider, never bigger. Feet or the lowest point of the body on the same baseline in each row. Keep the hero's signature prop only if the hero carries it in idle (hold it low and out of the way), otherwise stowed out of sight. Keep every limb and the prop inside its own cell with clear gaps, and keep facing RIGHT. For the kicks, the extended leg may reach far to the right, so keep the body left of centre in that cell.

```text
TOP LEFT: Crouch. Squat deep and compact with knees bent and rump low, back straight, head up looking right, both fists up guarding chin and chest. About two thirds of standing height. Both feet flat and planted.
TOP MIDDLE: Low kick, a crouching sweep. Stay low in a deep crouch, near hand planted on the ground in front, far leg swung out fully straight along the ground to the right with a big foot, other knee tucked under body.
TOP RIGHT: Front kick. Stand on the far leg, lean back a little, near leg snapped straight out to the right at waist height with a big foreshortened foot, near fist by chin, far fist guarding.
BOTTOM LEFT: Heavy roundhouse kick. Spin on the planted far foot, near leg swung wide and fully extended out to the right at head height, torso leaning back to the left for balance, arms flung out, determined face.
BOTTOM MIDDLE: Uppercut. Bend the knees low then leap, near fist driven straight UP above the head with the whole body stretched upward, feet just off the ground, far fist back by hip, mouth wide open in a shout.
BOTTOM RIGHT: Throw. Planted wide stance, lean forward to the right, both arms reaching far out in front at chest height with open grabbing hands as if gripping an unseen opponent about to be lifted. No opponent, no effects.
```

Notes for the art agent:

- Poses 1 and 2 are the low poses. A hero with a big hat, crest or tail keeps it. Do not shrink the head.
- Same face, same costume and same palette as the other sheets. No new props, no impact stars, no speed lines, no dust.
- Check that the head size matches the idle and that no pose touches a cell edge before saving. A pose that splits or touches its neighbour fails the pipeline ("No gutter"): redraw the sheet.
- The tool centres each pose on the feet anchor and puts its lowest pixel on the ground line. After the first build, use `nudges` in the spec (`"kick_1": [-6, 0]`, a negative y lifts the airborne uppercut) to move a pose. Look at `art_src/review/<id>_contact.png`: it now has eight rows.
- Build and check: `flock art_src/.pipeline.lock python3 tools/sprite_pipeline.py --both <id>` then `python3 tools/check_sprites.py <id>`.

## smirk (Update 3)

Use Shared style + Idle with the lineup alone. Use both references for the standard Move, Fight, Extra, Portrait and Combat templates. Replace green with magenta and #00ff00 with #ff00ff in Shared style, Grid and Portrait.

### smirk idle

```text
Use image 1 for style and proportions only. Draw ONE new original full-body sprite centered in a square canvas, three-quarter view facing screen RIGHT, idle ready stance with both feet planted, entire silhouette inside frame with wide empty margins. A lean, absurdly theatrical adult actor lost in a toy war movie. Natural fair peach skin, no makeup or face paint. Chestnut curls, arched tragic eyebrows, smug toothy smile and a huge brown curled stick-on moustache peeling away on one side. Dented olive helmet with a cream strip showing a single gold star symbol only. Torn sleeveless olive camo shirt, diagonal bandolier of chunky golden rubber toy prop bullets, rolled cream script at belt, short olive trousers and dark boots. Near fist down, far hand to screen right proudly holds a golden acting trophy: a laughing theatre mask atop a little gold plinth. No letters or writing anywhere. Original cartoon, no ethnic disguise.
```

### smirk subject

```text
Use image 1 for style only. The ONLY subject is the exact hero from image 2: Smirk Lazarus, lean theatrical actor with natural fair peach skin, no makeup, no face paint, no ethnic disguise. Chestnut curls, arched tragic eyebrows, toothy grin and huge curled brown moustache peeling on one side. Dented olive helmet with a single gold star symbol on cream patch, torn sleeveless olive camo shirt, golden rubber prop bandolier, rolled cream script at belt, dark boots. Laughing gold theatre mask trophy on plinth in idle and signature poses, stowed out of sight when hands are busy. Keep the same compact body, costume, palette, facial features and head size in all poses. No lettering.
```

### smirk extra

```text
TOP LEFT: Golden Statuette windup. Lean back dramatically, raise laughing gold theatre mask trophy behind head, ready to fling it.
TOP MIDDLE: Release. Lunge to screen right throwing the golden trophy, base of trophy still touching fingertips of outstretched hand. No effects.
TOP RIGHT: Action, extend one arm forward to screen right to toss an unseen object with open hand.
BOTTOM LEFT: Victory. Stand tall, huge grin, hold the trophy beside head like an actor giving an acceptance speech, other hand over heart.
BOTTOM MIDDLE: Same victory but lift that trophy triumphantly overhead, eyes squeezed shut with joy, keep other hand over heart and feet planted in identical position.
BOTTOM RIGHT: Normal idle like reference.
```

### smirk expression

```text
Theatrically tragic raised brows, smug toothy grin. Show the peeling corner of the brown moustache, curls, whole helmet with star symbol and top of the bandolier. No trophy in portrait.
```

## bossman (Update 3)

Use Shared style + Idle with the lineup alone. Use both references for the standard Move, Fight, Extra, Portrait and Combat templates. Replace green with magenta and #00ff00 with #ff00ff in Shared style, Grid and Portrait.

### bossman idle

```text
Use image 1 for style and proportions only. Draw ONE new original full-body sprite centered in a square canvas, three-quarter view facing screen RIGHT, idle ready stance with both feet planted, entire silhouette inside frame with wide empty margins. A furious very stocky bald cartoon movie studio boss. Completely bald shiny round dome, tiny ears, enormous thick black square glasses with clear lenses framing angry eyes, clenched teeth, absurdly big chin. Tan open dress shirt with wide collar and rolled-up short sleeves, dark tufts of hair on exposed chest, very hairy forearms and knuckles, two thick gold chains, huge gold wristwatch, high pleated chocolate brown slacks, black shoes. In his far hand to screen right a huge black 1980s brick mobile phone with long antenna and big blank keypad buttons, held upright beside his face. A thick bundle of mint banknotes with a gold band tucked into his belt. Other fist down. No text, numbers, logos or symbols. Original toy shapes.
```

### bossman subject

```text
Use image 1 for style only. The ONLY subject is the exact hero from image 2: Les Bossman, furious stocky bald cartoon movie studio boss. Completely bald shiny round dome, huge thick black square glasses with clear lenses framing angry eyes, enormous chin. Tan open dress shirt with rolled sleeves, hairy chest, hairy forearms and knuckles, gold chains and huge gold watch on near wrist, mint cash bundle at belt, pleated chocolate brown slacks, black shoes. Huge black brick mobile phone with long antenna and blank buttons in idle and signature poses, stowed out of sight when hands are busy. Keep the same compact body, costume, palette, facial features and head size in all poses. No text or numbers.
```

### bossman extra

```text
TOP LEFT: Speakerphone Scream windup. Lean back, cheeks puffed drawing breath, hold huge black brick mobile phone in front of face with far hand, near fist pulled back.
TOP MIDDLE: Release. Lunge to screen right, mouth as wide open as possible, yelling into the brick phone thrust forward. No effects.
TOP RIGHT: Action, extend one arm forward to screen right to toss an unseen object with open hand.
BOTTOM LEFT: Victory. Joyful disco dance with huge grin, near index finger pointing diagonally down across body, far hand on hip, both shoes planted. Phone stowed.
BOTTOM MIDDLE: Same dance but near index finger now points diagonally up to the sky on screen left, keep huge grin, far hand on hip and feet planted in identical position. Phone stowed.
BOTTOM RIGHT: Normal idle like reference.
```

### bossman expression

```text
Eyes bulging behind thick black glasses, one brow higher, huge mouth shouting furiously, prominent lower jaw. Include whole bald dome and top of the gold chains. No phone in portrait.
```

## slayclaus (Update 3)

Use Shared style + Idle with the lineup alone. Use both references for the standard Move, Fight, Extra, Portrait and Combat templates. Use green throughout.

### slayclaus idle

```text
Use image 1 for style and proportions only. Draw ONE new original full-body sprite centered in a square canvas, three-quarter view facing screen RIGHT, idle ready stance with both feet planted, entire silhouette inside frame with wide empty margins. A huge burly grumpy Santa toy, weary heavy white eyebrows, one purple bruised eye and one glaring eye, big rosy nose, messy white beard and a clenched scowl. Floppy red cap with cream pompom, battered torn bright red short coat with dirty white fur trim, black fingerless gloves on giant fists, wide black belt with golden buckle, candy cane in holster, black boots. A tied tan gift sack on his back. His far hand holds a huge toy sledgehammer with a broad chunky dark steel head and red and white candy-stripe handle resting upright beside him to screen right, no higher than the hat. Near fist down. Original cartoon, simple bold shapes, no lettering.
```

### slayclaus subject

```text
Use image 1 for style only. The ONLY subject is the exact hero from image 2: Slay Claus, burly grumpy Santa toy with one purple bruised eye, thick white eyebrows, big rosy nose and messy white beard. Floppy red cap, torn bright red short coat with dirty white fur trim, black fingerless gloves, gold buckle and candy cane in holster at belt, black boots and tied tan sack on back. Huge dark steel toy sledgehammer with red and white candy-stripe handle in idle and signature poses, stowed out of sight when hands are busy. Keep the same compact body, costume, palette, facial features and head size in all poses. Keep wide empty gaps between all sprites.
```

### slayclaus extra

```text
TOP LEFT: The Naughty Stick windup. Lean back, raise huge toy hammer up behind head with both hands, ready for an overhead smash. Keep hammer inside cell.
TOP MIDDLE: Release. Wide low lunge, swing the same hammer down, both hands on candy-striped handle, steel head hitting the floor to the right of his boots. No effects.
TOP RIGHT: Action, extend one arm forward to screen right to toss an unseen object with open hand. No hammer.
BOTTOM LEFT: Victory. Stand tall, huge weary grin, near fist raised triumphantly beside head, far hand on the upright hammer like idle.
BOTTOM MIDDLE: Same victory but pump that fist straight up above head, keep hammer and feet planted in identical position.
BOTTOM RIGHT: Normal idle like reference.
```

### slayclaus expression

```text
Exhausted glare, one purple black eye, weary scowl showing gritted teeth, bright red nose, thick bushy white eyebrows and wild white beard. Include whole cap and pompom. No hammer in portrait.
```

## Combat sheet references and prompts for heroes 1–10

For `mcpain`, `wuhoo`, `governator`, `bride`, `deadfool`, `tuxinator`, `wolfgang`, `germinator`, `riley`, `bones`, use the Combat sheet recipe above with the built-in image generator. Attach `art_src/raw/characters/<id>_move.png` as image 3 after the lineup and design. For `governator`, use “magenta margins” in Grid and the magenta backdrop in Shared style. Append this common block after the six poses, then the matching hero block below, each on a new line. McPain uses just the common block. These are the prompts for the accepted sheets.

```text
Image 3 is the same hero's existing sprite sheet. Match its scale, head size, outline, palette and grid exactly, with NEW poses as above. Keep feet on the same baseline within each row. Keep the two crouches low without shrinking the head. For all three kicks show a distinct straight leg reaching far out to the RIGHT with a large foot clearly beyond the fists. Body left of centre, clear gaps all around each sprite. Low sweep at floor level, front kick horizontal at belt level, heavy kick diagonally UP to head height. No new props or effects.
```

### wuhoo combat

```text
Pose emphasis for this tiny master: in TOP LEFT and TOP MIDDLE his big beard nearly touches his sandals, head low between his knees, hiding most of the robe, rump nearly on the ground, hat tilted left. These two sprites only 320 px tall including hat with large empty space above. BOTTOM MIDDLE: one enormous punching fist must rise visibly HIGH above the party hat, forearm vertical with elbow by ear, legs together trailing below. Keep his round head and big grin throughout.
```

### governator combat

```text
Push the contrast between poses. Knees high to the chest in both deep crouches, only 300 pixels tall with lots of room above the head. On uppercut, large fist clearly higher than the head, forearm vertical. Leave clear background between each pose and its neighbors. Match image 3’s MAGENTA background and keep the compact toy prop mounted behind him throughout.
```

### bride combat

```text
Push the contrast between poses. Knees high to the chest in both deep crouches, only 300 pixels tall with lots of room above the head. On uppercut, large fist clearly higher than the head, forearm vertical. Leave clear background between each pose and its neighbors. Keep both hands free throughout. Pin small red bouquet to belt. Show both chunky RED boots clearly on all kicks, veil flying left, dress as in image 3.
```

### deadfool combat

```text
Push the contrast between poses. Knees high to the chest in both deep crouches, only 300 pixels tall with lots of room above the head. On uppercut, large fist clearly higher than the head, forearm vertical. Leave clear background between each pose and its neighbors. As in the running poses of image 3, both hands are free, chicken stowed out of sight. Keep curled shoes clearly visible. Mask always has a playful toothy grin.
```

### tuxinator combat

```text
Push the contrast between poses. Knees high to the chest in both deep crouches, only 300 pixels tall with lots of room above the head. On uppercut, large fist clearly higher than the head, forearm vertical. Leave clear background between each pose and its neighbors. Squash round belly down low in the two crouches. Two orange webbed feet only per pose. For each kick stretch one navy leg far to right ending in a big bright orange webbed foot well clear of the white belly and flipper fists. Keep shiny sunglasses and all three fish.
```

### wolfgang combat

```text
Push the contrast between poses. Knees high to the chest in both deep crouches, only 300 pixels tall with lots of room above the head. On uppercut, large fist clearly higher than the head, forearm vertical. Leave clear background between each pose and its neighbors. Keep bow quiver, curled wig, moustache, red headband and costume as in the running poses of image 3. Hands free, violin stowed. Each kick has a dark boot at the very end of a long extended camo trouser leg.
```

### germinator combat

```text
Push the contrast between poses. Knees high to the chest in both deep crouches, only 300 pixels tall with lots of room above the head. On uppercut, large fist clearly higher than the head, forearm vertical. Leave clear background between each pose and its neighbors. The single friendly teal eye and blue smile mask remain clear throughout, even in uppercut. Keep his mop strapped behind him and his hands free. On each kick, the extended silver jointed leg ends in a large grey steel boot.
```

### riley combat

```text
Push the contrast between poses. Knees high to the chest in both deep crouches, only 300 pixels tall with lots of room above the head. On uppercut, large fist clearly higher than the head, forearm vertical. Leave clear background between each pose and its neighbors. CRITICAL asymmetric costume. In ALL six poses, including the uppercut, the large YELLOW loader arm is on the LEFT side of the picture, with a steel piston at the elbow. The smaller dark glove is on the RIGHT side of the picture. BOTTOM MIDDLE UPPERCUT: follow the jump in image 3 bottom right for which arm goes where. Only the yellow fist rises high up on screen LEFT beside her hair, clearly above the goggles; the small dark fist stays down at her belt on screen RIGHT. Bracing on yellow hand for sweep. Throw with one open yellow gauntlet and one open dark glove. Dark boots.
```

### bones combat

```text
Push the contrast between poses. Knees high to the chest in both deep crouches, only 300 pixels tall with lots of room above the head. On uppercut, large fist clearly higher than the head, forearm vertical. Leave clear background between each pose and its neighbors. Keep his round glasses, fedora, grinning jaw and red neckerchief clear. Both hands free with compact coiled whip tucked behind belt. Show a straight bony shin and big brown boot at the end of each extended kick. For the uppercut, one large bony fist punches above the hat. IMPORTANT for BOTTOM RIGHT: draw two clearly SEPARATE arms like a big open hug towards screen right, with a green gap between the arms. One open grabbing hand reaches up at eye height, the other open hand reaches forward at waist height. Both arms fully visible, one higher and one lower, NOT overlapped.
```

## Combat sheets for ohno through major

Use the combat template with `art_src/raw/characters/<id>_move.png` as the third reference. Match the Grid standing height to the idle pose in that sheet. Use magenta for ohno, juan, creditor and major. Use green for the others.

| Hero | Standing height in pixels |
| --- | ---: |
| ohno | 463 |
| maxine | 472 |
| juan | 428 |
| yeti | 442 |
| robochop | 434 |
| ian | 432 |
| shhnobi | 470 |
| gran | 461 |
| creditor | 458 |
| major | 449 |

Insert this block between Grid and the six poses. Append the hero’s block below after the poses. Ohno has no extra block.

```text
Use image 3 as the exact reference for sprite scale, head size, colors and outline. Draw six NEW unarmed poses in this exact order. All handheld items stowed out of sight. Keep the same head size even when crouching. Keep the body left of center for the three kicks so the fully stretched leg and big foot stick WAY OUT to screen RIGHT with a clear silhouette. Full figure visible, no overlap between sprites, leave clean gaps between rows and columns.
```

### maxine combat

```text
Each pose must have exactly ONE silver prosthetic leg and ONE black booted leg. In the top middle it is the silver leg extended out. Top right and bottom left the silver foot is planted, the black boot kicks.
```

### juan combat

```text
Keep scarf and coat tails short, blowing left around the back. Keep the legs clearly visible in front of the coat in each kick.
```

### yeti combat

```text
Allow enough clear green space between all six of these very wide figures. Emphasize the black trouser leg ending with a big black dress shoe with a glint of light on the toe, far to the right in each of the three kicks.
```

### robochop combat

```text
Both hands are armored in blue. Keep helmet crest and chest star. Leave a wedge of green between the two legs on each standing kick. Distinct oversized steel blue kicking boots.
```

### ian combat

```text
Short cape and hair streaming behind, leave clear space around each silhouette. Bare leg ends in a big brown boot kicked far to the right in each kick. No scissors, comb in belt.
```

### shhnobi combat

```text
The mask covers her mouth even during the uppercut. Keep her glasses on, and two pencils in her bun. Book is stowed behind her, both hands free.
```

### gran combat

```text
Each of the three kicks shows one visible fully extended leg with a VERY prominent fluffy cream slipper facing right at the end, well clear of her purple skirt. Keep pink floral shawl, joyful face. Both hands free, handbag stowed out of sight. IMPORTANT: bottom middle is a huge UPWARD punch, with arm stretched long vertically on screen right, clenched fist much HIGHER THAN HER BUN and open space between fist and head, body fully extended in midair, knees bent back behind her. This must be the tallest figure on the sheet.
```

### creditor combat

```text
Keep the teal ponytail and golden eyes, business suit and red tie. Briefcase stowed out of sight. Bottom middle rising punch with a clenched teal fist reaching above the ponytail. In each kick clearly show the extended gray trouser leg ending in a large black shoe.
```

### major combat

```text
Keep EXACTLY one robotic arm on the far side (viewer right) and one bare brown arm on the near side (viewer left) in EVERY sprite. Uppercut with the SILVER robot fist reaching much higher than the hat, bare brown fist down. On the sweep the bare hand is on the ground, metal fist guarding. Throw has one bare arm with fingerless glove and one silver mechanical hand. No sparks.
```
