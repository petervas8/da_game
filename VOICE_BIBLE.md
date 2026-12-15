# VOICE_BIBLE.md — Action Arcade voices

Status: v1. Source of truth for every spoken clip is `art_src/voice/lines.json`.
This file explains it for humans. The line tables in section 6 are generated from the JSON.

## 1. Purpose and tone

Voices are a big part of the charm. Each hero should be known from one bark with your eyes shut.

- **Tone:** Saturday-morning action movie. Loud, warm, silly. Never mean.
- **Family-friendly:** no swearing (not even mild), no slurs, no sexual jokes, no jokes about real people.
  **Update 3 exception:** the film-set heroes (`bossman`, `smirk`) may have a bleeped swear in the *text*, always
  written `#@!%` and never a real word. PG-13 at most. No slurs, ever. See section 3 for how those lines are generated.
- **Original only:** no film quotes, no close paraphrases of famous catchphrases, no real actor names or impressions.
  Heroes parody *archetypes*, not people. Accents are light flavour, never a mockery of a group.
- **Short:** barks are 1-7 words, nothing over 12. They play over fast gameplay.
- **Works everywhere:** in games 1-5 heroes are cosmetic, so most events (select, intro, hurt, pickup, ko,
  victory, defeat, taunt, non-verbal) must fit any game. Only `special` lines name Action Arena moves.
- **Each hero has one comic engine** (McPain: tired; Tuxinator: computer errors; Creditor: debt collection;
  Shhnobi: library rules...). Every line goes through that engine. If a line could be swapped to another hero,
  rewrite it.

## 2. The TTS system and its limits

We use Gemini TTS (`gemini-3.8-flash-tts`, fallback `gemini-3.8-flash-lite-tts`). See
`docs/research/TTS_RESEARCH.md`.

- **Prebuilt voices only** (the 30 named voices) unless voice design or the extended library has been tested
  and approved. The docs do not give a gender for any voice, so each speaker lists **3 candidates** chosen by the
  documented descriptor (Gravelly, Firm, Smooth...). Audition all three, keep the best, and write the winner first
  in `voiceCandidates`.
- **No accent switch.** Accents are asked for in the style text. Results may vary. If an accent sounds bad or
  offensive, drop it from the style rather than push it.
- **Never imitate a real actor or person.** Do not name actors in styles. Do not clone voices.
- **The text is read verbatim.** Stage directions inside `text` would be spoken. Delivery goes in `style`.
- **Inline tags use angle brackets**: `<laugh> <chuckle> <giggle> <cackle> <grunt> <groan> <growl> <grr> <gasp>
  <shout> <shriek> <cheer> <hiss> <tsk> <snicker> <whispers> <argh>` and others from the research doc. They are only
  used in the five non-verbal events. Each non-verbal line pairs a tag with a short real word ("Heh. <chuckle>
  Figures.") so the model makes an actual sound and not silence.
- **Short, stable style.** One style string per speaker, the same on every line (long or changing styles cause voice
  drift). A per-line `style` only adds a few words for that line.
- Free tier sends text to Google for training. Our lines are not secret, so this is fine.

## 3. Generation prompt

One request per line. No batching.

| Field | Value |
|---|---|
| `model` | `gemini-3.8-flash-tts` |
| voice | the first entry of `voiceCandidates` (after auditions) |
| `text` | the line's `text`, exactly |
| `style` (`speech_metadata.style`) | speaker `style`; if the line has a `style`, append `". " + line.style` |
| output | WAV, 24 kHz, mono, 16-bit |

Example for `tuxinator/ko_1`: voice `Charon`, text `Your process has been terminated!`, style
`Very deep, calm, confident and unhurried. Low pitch, dry, every word a command.`

Example with a line style, `gran/battlecry_1`: text `<growl> Granny's ANGRY now!`, style
`Sweet, warm old grandmother, slightly frail and cosy. Medium-high pitch, kind, with sudden low menace. sudden deep menace`.

**Bleeped words (`#@!%`).** The subtitle keeps `#@!%`. For the TTS request the writer swaps each `#@!%` for the word
"beep" (so the model leaves a short gap); the post step then lays a 1 kHz censor bleep over that word. The engine plays
no bleep of its own yet.

Capital words (`NOT`, `ANGRY`) mean emphasis. `...` means a short pause. Make 3 takes per line, keep the best.

## 4. Audio post-processing

Applied with ffmpeg after generation, from each speaker's `post` field, to push voices further apart:

| Field | Meaning |
|---|---|
| `pitchSemitones` | pitch shift without changing speed (e.g. `rubberband` or `asetrate` + `atempo`) |
| `tempo` | speed factor without changing pitch (`atempo`) |
| `effect` | `none`; `robot` (light ring-mod / comb filter); `radio` (band-pass ~300-3400 Hz, slight drive); `small` (pitch up feel, thin EQ); `monster` (low shelf boost, light layered octave-down); `whisper` (high-pass, airy) |

Keep effects light. The words must stay clear. If an effect hurts clarity, turn it down, not the volume up.

## 5. Speakers

Every speaker below except `smirk`, `bossman` and `slayclaus` (Update 3) is also in `art_src/voice/lines.json`. The JSON wins if they ever disagree for those 18. The three newer speakers are defined here and in `src/data/voices.ts` until the voice tool adds them to the JSON.

### John McPain (`mcpain`)

- **Voice candidates (audition in this order):** Algenib, Zubenelgenubi, Umbriel. Gravelly gives the worn-out, slept-in-the-car texture; Casual and Easy-going keep the dry, unbothered delivery if Algenib is too rough.
- **Style string:** "Tired, dry New York wisecracker. Medium-low pitch, unhurried, sighing, deadpan sarcasm, worst day ever."
- **Accent:** Light New York.
- **Personality:** An ordinary cop who has had the worst day of his life every day for years. Barefoot, taped together, complains constantly, never gives up.
- **Emotional range:** Flat and weary most of the time. Pain is a grumble, not a scream. Wins sound surprised, almost annoyed.
- **Pronunciation:** "McPain" = mick-PAIN.
- **Post-processing:** pitch -1 semitones, tempo 1.0, effect `none`.

### Jungle Governator (`governator`)

- **Voice candidates (audition in this order):** Alnilam, Orus, Gacrux. Firm voices carry the booming, slow, proud delivery; Gacrux (Mature) adds weight if the Firm voices sound too young.
- **Style string:** "Booming, slow and proud, thick Central-European accent. Low pitch, every word a campaign speech."
- **Accent:** Thick Central-European (generic, not any real person). There is no accent switch in the TTS, so the style text asks for it; audition all three voices for the best result.
- **Personality:** A jungle commando who got elected and never stopped campaigning. Treats every fight like a vote and every hit like a law.
- **Emotional range:** Proud and loud. Hurt is outrage ("unconstitutional!"). Defeat is a demand for a recount, never sadness.
- **Pronunciation:** "Governator" = GUV-er-nay-tor. "Filibuster" = FILL-ih-bus-ter. "Veto" = VEE-toh.
- **Post-processing:** pitch -1 semitones, tempo 0.95, effect `none`.

### Runaway Bride (`bride`)

- **Voice candidates (audition in this order):** Erinome, Kore, Autonoe. Clear gives crisp, posh diction; Firm sells the fury; Bright keeps the sparkle under the rage.
- **Style string:** "Posh, crisp English, furious but polite, one bad second away from screaming. Medium pitch, clipped."
- **Accent:** Posh southern English.
- **Personality:** Her wedding night turned into a horror film and she is done with it. Very polite words, very angry tone.
- **Emotional range:** Tight, icy control that snaps into shrieks on big moments. Wins are sarcastic hostess speeches.
- **Pronunciation:** "darling" = DAH-ling (non-rhotic).
- **Post-processing:** pitch +0 semitones, tempo 1.0, effect `none`.

### DeadFool (`deadfool`)

- **Voice candidates (audition in this order):** Puck, Sadachbia, Laomedeia. Upbeat and Lively voices give the fast, smug, grinning patter; he must sound like he is winking at the camera.
- **Style string:** "Fast, smug, cheeky, talking to the audience. Bright, playful, quick pace, grinning."
- **Accent:** Neutral American.
- **Personality:** A jester-mercenary who knows he is in a video game and keeps talking to the players. Never serious, never quiet.
- **Emotional range:** Always performing. Pain is fake-dramatic. Losing is an excuse. Winning is a curtain call.
- **Pronunciation:** "DeadFool" = DED-fool, one word.
- **Post-processing:** pitch +0 semitones, tempo 1.05, effect `none`.

### Tuxinator (`tuxinator`)

- **Voice candidates (audition in this order):** Charon, Schedar, Orus. Informative and Even give the calm, flat certainty of a sysadmin who has seen everything; Orus (Firm) for more weight.
- **Style string:** "Very deep, calm, confident and unhurried. Low pitch, dry, every word a command."
- **Accent:** Neutral.
- **Personality:** A muscle-bound penguin who runs on open source. Never raises his voice. Every insult is a computer error.
- **Emotional range:** Calm at all times. Even pain is a status report. Only the battle cry gets loud.
- **Pronunciation:** "sudo" = SOO-doo. "kernel" = KUR-nul. "Arch" = like "arch" (artch). "Tux" = tucks.
- **Post-processing:** pitch -3 semitones, tempo 0.97, effect `none`.

### Lone Wolfgang (`wolfgang`)

- **Voice candidates (audition in this order):** Gacrux, Sadaltager, Rasalgethi. Mature gives a grand, rich concert-hall voice; Knowledgeable and Informative suit a pompous maestro.
- **Style string:** "Grand, theatrical maestro, rolling every R. Rich, low-medium pitch, dramatic pauses, enormous ego."
- **Accent:** Vague Continental European, rolled R's.
- **Personality:** A one-man army who is also a one-man orchestra. Fights like he is conducting. Hates bad rhythm more than enemies.
- **Emotional range:** Grandiose. Pain is artistic offence. Defeat is a tragic opera.
- **Pronunciation:** Roll the R in "Brrravo" and "Crrrescendo". "Allegro" = ah-LEG-roh. "Forte" = FOR-tay. "Staccato" = stuh-KAH-toh.
- **Post-processing:** pitch +0 semitones, tempo 1.0, effect `none`.

### Master Wu-Hoo (`wuhoo`)

- **Voice candidates (audition in this order):** Sadachbia, Achird, Leda. Lively and Friendly carry the cheerful giggle; Leda (Youthful) can be pitched and aged by style for a sprightly old man.
- **Style string:** "Very old, tiny, cheerful martial-arts master. Higher pitch, giggly, bouncy, then sudden loud shouts."
- **Accent:** Neutral, slightly creaky old voice. Do not use a fake East Asian accent.
- **Personality:** A tiny old master who treats every fight as a party. Wise for one second, silly for ten.
- **Emotional range:** Giggles and sudden yells. Pain is a creaky "my old bones". Never angry.
- **Pronunciation:** "Wu-Hoo" = woo-HOO, like a happy whoop. "Chi-Yah" = chee-YAH.
- **Post-processing:** pitch +2 semitones, tempo 1.05, effect `small`.

### The Germinator (`germinator`)

- **Voice candidates (audition in this order):** Schedar, Iapetus, Charon. Even gives the flat, polite machine; Clear keeps the diction precise; Charon as a deeper backup.
- **Style string:** "Flat, polite, monotone machine. Even pitch, precise, calm, like a cleaning robot's announcement."
- **Accent:** None. Machine-neutral.
- **Personality:** A killer cyborg from a spotless future, reprogrammed to hate germs. Unfailingly polite while mopping you up.
- **Emotional range:** Monotone always. Emotion is reported, not felt ("Contamination detected").
- **Pronunciation:** "Germinator" = JUR-min-ay-tor. "99.9" is written out as words.
- **Post-processing:** pitch -1 semitones, tempo 1.0, effect `robot`.

### Ripsaw Riley (`riley`)

- **Voice candidates (audition in this order):** Pulcherrima, Kore, Algenib. Forward and Firm give a blunt, no-nonsense working voice; Gravelly for extra grit.
- **Style string:** "Gruff, practical, working-class mechanic. Medium-low pitch, blunt, unimpressed, a bit tired."
- **Accent:** Working-class American.
- **Personality:** A space mechanic who has fought monsters on three ships and still has to file the repair reports. Nothing impresses her.
- **Emotional range:** Dry and blunt. Pain is irritation. Wins are "job done", never gloating.
- **Pronunciation:** "Ripsaw" = RIP-saw.
- **Post-processing:** pitch +0 semitones, tempo 1.0, effect `none`.

### Montana Bones (`bones`)

- **Voice candidates (audition in this order):** Rasalgethi, Sadaltager, Gacrux. Informative and Knowledgeable are made for a lecturer; Mature for an older, dustier professor.
- **Style string:** "Old-school British professor, rattly and dusty. Medium pitch, brisk, enthusiastic, slightly creaky."
- **Accent:** Old-fashioned received pronunciation, slightly creaky.
- **Personality:** A skeleton archaeologist who has been "getting out alive" for so long he forgot he didn't. Lectures mid-fight.
- **Emotional range:** Cheerful and scholarly. Pain is a named bone. Defeat is "falling apart", literally.
- **Pronunciation:** "tibia" = TIB-ee-uh. "femur" = FEE-mur. "Montana" = mon-TAN-uh.
- **Post-processing:** pitch +0 semitones, tempo 1.0, effect `none`.

### Agent Double-Oh-No (`ohno`)

- **Voice candidates (audition in this order):** Algieba, Despina, Iapetus. Smooth voices give the suave charm; Clear for precise diction that makes the mishaps funnier.
- **Style string:** "Smooth, suave British charm that keeps going wrong. Medium-low pitch, velvety, then flustered."
- **Accent:** Smooth southern English.
- **Personality:** A super spy with perfect manners and terrible luck. Every gadget misfires, every entrance hits a doorframe.
- **Emotional range:** Velvet calm cracking into "oh no". Wins sound like accidents he takes credit for.
- **Pronunciation:** "Double-Oh-No" = DUB-ul oh NO. "Licence" = LIE-sence.
- **Post-processing:** pitch +0 semitones, tempo 1.0, effect `none`.

### Mad Maxine (`maxine`)

- **Voice candidates (audition in this order):** Laomedeia, Fenrir, Zephyr. Upbeat and Excitable give the loud, laughing energy; Bright for a sharper edge.
- **Style string:** "Loud, rough, laughing Australian road warrior. Raspy, fast, big grin, always half shouting."
- **Accent:** Broad Australian.
- **Personality:** Queen of the scrapyard. Loves engines, loud noises and hitting things with a wrench. Laughs at pain.
- **Emotional range:** Loud and happy. Pain makes her laugh. Defeat is a mechanical excuse.
- **Pronunciation:** "ute" = YOOT (a pickup truck). "Strewth" = STROOTH. "mate" = broad "mite".
- **Post-processing:** pitch +0 semitones, tempo 1.0, effect `none`.

### The Chosen Juan (`juan`)

- **Voice candidates (audition in this order):** Enceladus, Achernar, Algieba. Breathy and Soft give the calm, mystical hush; Smooth as a fuller backup.
- **Style string:** "Calm, mystical, soft Spanish accent. Medium-low, slow, breathy, gentle, serene."
- **Accent:** Soft Spanish (Latin American or Castilian, whichever the voice does best).
- **Personality:** A trench-coat hacker who might be the chosen one. Probably. Sees the world as code and is very relaxed about it.
- **Emotional range:** Serene. Pain is a mild bug. Victory is quiet certainty. Only the battle cry rises.
- **Pronunciation:** "Juan" = HWAHN (so the "Chosen One" pun lands). "Deja vu" = DAY-zhah VOO. "Ole" = oh-LAY. "amigo" = ah-MEE-go.
- **Post-processing:** pitch +0 semitones, tempo 0.97, effect `none`.

### Baba Yeti (`yeti`)

- **Voice candidates (audition in this order):** Orus, Algenib, Alnilam. Firm and Gravelly give the huge, quiet weight; post pitch-down makes him the deepest voice in the cast.
- **Style string:** "Quiet, very deep, slow, few words, Slavic accent. Low pitch, calm, flat, menacing but gentle."
- **Accent:** Generic Slavic, light. Do not overdo it.
- **Personality:** An unstoppable abominable hitman who only wants to finish his contract and go home to his puppy.
- **Emotional range:** Almost no range, which is the joke. A tiny "hm" is a big emotion. Only the puppy makes him react.
- **Pronunciation:** "Baba" = BAH-bah. "Yeti" = YET-ee.
- **Post-processing:** pitch -3 semitones, tempo 0.92, effect `none`.

### RoboChop (`robochop`)

- **Voice candidates (audition in this order):** Iapetus, Kore, Alnilam. Clear and Firm give clipped, official diction; the robot post effect does the rest.
- **Style string:** "Clipped, official, robotic police unit. Medium pitch, precise, short pauses between words, no emotion."
- **Accent:** None.
- **Personality:** Part man, part machine, all karate. Reads everything like a police report, then chops it.
- **Emotional range:** Official at all times. Pain is "noted". Karate words get extra punch.
- **Pronunciation:** "RoboChop" = ROH-boh-chop.
- **Post-processing:** pitch +0 semitones, tempo 1.0, effect `radio`.

### Ian the Barber-ian (`ian`)

- **Voice candidates (audition in this order):** Sulafat, Gacrux, Achird. Warm is exactly his big, friendly voice; Mature for size; Friendly as backup.
- **Style string:** "Huge, warm, cheerful Scottish barbarian barber. Low pitch, booming, friendly, proud of his work."
- **Accent:** Scottish.
- **Personality:** A giant sword barbarian who became a barber and loves it. Fights to give everyone a better haircut.
- **Emotional range:** Warm and booming. Pain is about his hair or beard. Wins are a happy shop owner.
- **Pronunciation:** "Och" = OCH (throaty ch). "Ach" = ACH. "wee" = small. "Barber-ian" = BAR-ber-ee-un, pun on "barbarian".
- **Post-processing:** pitch -1 semitones, tempo 1.0, effect `none`.

### Shhnobi (`shhnobi`)

- **Voice candidates (audition in this order):** Achernar, Enceladus, Vindemiatrix. Soft and Breathy suit a whisper; Gentle as backup. Almost every line is whispered, so this voice must whisper cleanly.
- **Style string:** "Fierce, strict whisper, like a librarian who will end you. Sharp consonants, controlled, quiet but intense."
- **Accent:** Neutral.
- **Personality:** A ninja librarian. Silence is her weapon and her rule. She hates noise, late books and dog-eared pages.
- **Emotional range:** Whisper from start to finish. Anger is a sharper whisper. The joke is that even her battle cry is whispered.
- **Pronunciation:** "Shhnobi" = shh-NO-bee (a hushed "shinobi"). "SHHH" = a long, sharp shush, not a word.
- **Post-processing:** pitch +0 semitones, tempo 1.0, effect `none`.

### Gran Hellsing (`gran`)

- **Voice candidates (audition in this order):** Vindemiatrix, Sulafat, Achernar. Gentle and Warm sell the sweet granny; Soft for a frailer sound. Menace comes from per-line style.
- **Style string:** "Sweet, warm old grandmother, slightly frail and cosy. Medium-high pitch, kind, with sudden low menace."
- **Accent:** Light northern English.
- **Personality:** A sweet old lady who has hunted monsters for sixty years. Offers you a biscuit, then garlic, then pain.
- **Emotional range:** Sugary kindness that drops into a cold, low growl on a few lines. The switch is the joke.
- **Pronunciation:** "Hellsing" = HELL-sing. "dearie" = DEER-ee.
- **Post-processing:** pitch +1 semitones, tempo 1.0, effect `none`.

### The Creditor (`creditor`)

- **Voice candidates (audition in this order):** Sadaltager, Charon, Schedar. Knowledgeable and Informative give a cold, corporate tone; Even for flat menace. The monster post effect adds the alien.
- **Style string:** "Cold, clipped, corporate debt collector. Low pitch, precise, emotionless, slight hiss on S sounds."
- **Accent:** None. Cold corporate.
- **Personality:** An alien trophy hunter who works for a galactic collections agency. Hunts you for an unpaid balance.
- **Emotional range:** Icy and polite. Pain is "a charge for damages". Only the battle cry shows the hunter.
- **Pronunciation:** "Creditor" = CRED-ih-tor.
- **Post-processing:** pitch -2 semitones, tempo 1.0, effect `monster`.

### Major Malfunction (`major`)

- **Voice candidates (audition in this order):** Kore, Fenrir, Pulcherrima. Firm for command; Excitable for the shouting; Forward for bluntness. Must shout clearly without distorting.
- **Style string:** "Shouting drill sergeant, loud and clipped, with occasional stutters and glitches. Medium pitch, barking every word."
- **Accent:** Neutral American military.
- **Personality:** A veteran drill sergeant with a robot arm that never quite works. Yells everything, including compliments.
- **Emotional range:** Loud to louder. Glitches (stutters) are written into the text. Defeat slows down like a battery dying.
- **Pronunciation:** "Atten-SHUN" = drill call for "attention". "Ma-ma-malfunction" is a written stutter, keep it.
- **Post-processing:** pitch +0 semitones, tempo 1.0, effect `none`.

### Smirk Lazarus (`smirk`)

- **Voice candidates (audition in this order):** Algieba, Enceladus, Iapetus. Smooth gives the plummy actor's voice; Breathy for the tragic hush; Clear if the others blur.
- **Style string:** "Overwrought, theatrical method actor, drifting between made-up accents mid-sentence. Medium-low pitch, dramatic pauses, deadly serious."
- **Accent:** Invented. He drifts between vague stage accents inside one line (a stray "zey", a stray "ahoy"). None of them is a real place or group.
- **Personality:** A method actor still in his war-film role long after the film wrapped. Collects awards, treats every fight as a scene, and is sure he is being filmed.
- **Emotional range:** Always on stage. Pain is "that one was real". Defeat is a tragedy, victory is a wrap party. Quick, dry flashes of panic when the moustache slips.
- **Pronunciation:** "Smirk" = SMURK. "Lazarus" = LAZ-uh-russ. "moustache" = muh-STASH.
- **Post-processing:** pitch +0 semitones, tempo 0.98, effect `none`.

### Les Bossman (`bossman`)

- **Voice candidates (audition in this order):** Fenrir, Zephyr, Pulcherrima. Excitable is the rapid-fire shouting; Bright for the manic joy; Forward for the bullying.
- **Style string:** "Rapid-fire shouting studio boss, loud and bullying, with sudden joyful bursts. Medium pitch, fast, every sentence an order."
- **Accent:** Neutral American.
- **Personality:** A screaming movie-studio boss who fires people mid-sentence and always has a phone in his hand. Cannot stay angry when the dance break starts.
- **Emotional range:** Loud, louder, then a sudden happy yelp. Threats are bleeped (`#@!%`). Defeat is a lawsuit.
- **Pronunciation:** "Bossman" = BOSS-man. "Les" = LESS.
- **Post-processing:** pitch +1 semitones, tempo 1.08, effect `none`.

### Slay Claus (`slayclaus`)

- **Voice candidates (audition in this order):** Algenib, Umbriel, Orus. Gravelly gives the worn-out growl; Easy-going for the weary drawl; Firm for the menace.
- **Style string:** "Gruff, weary, burned-out old man. Low pitch, slow, a jolly 'ho ho' that turns into quiet menace."
- **Accent:** Neutral.
- **Personality:** A burned-out Santa turned action hero. Tired of the sleigh and the elves, never tired of the list. Hits things because he does not know how the magic works.
- **Emotional range:** Flat and weary. Jolly for one second, then cold. Wins sound like a bad Christmas shift ending.
- **Pronunciation:** "Slay Claus" = SLAY KLAWZ.
- **Post-processing:** pitch -2 semitones, tempo 0.96, effect `none`.

### Announcer (`announcer`)

- **Voice candidates (audition in this order):** Fenrir, Puck, Sadachbia. Excitable is the classic big-ring energy; Upbeat and Lively as backups. Must not share a voice with a hero who is likely to speak at the same time; Fenrir is only a third-choice candidate for Maxine and Major.
- **Style string:** "Energetic, over-the-top arcade ring announcer with a big grin in the voice. Loud, punchy, drawn-out vowels."
- **Accent:** Neutral American.
- **Personality:** The voice of Action Arcade. Treats a paddle game like a heavyweight title fight.
- **Emotional range:** Always hyped. Countdown is crisp. Names are stretched out like ring introductions.
- **Pronunciation:** "K. O." = KAY-OH. "Wu-Hoo" = woo-HOO. "Shhnobi" = shh-NO-bee. "Juan" = HWAHN. "McPain" = mick-PAIN. "Germinator" = JUR-min-ay-tor.
- **Post-processing:** pitch +0 semitones, tempo 1.0, effect `none`.

## 6. Approved lines

Generated from `art_src/voice/lines.json` (v1 heroes). The three Update 3 heroes (`smirk`, `bossman`, `slayclaus`) and their announcer name lines live in `src/data/voices.ts` and here until the voice tool syncs `lines.json`. Total: **842** lines. A per-line style (if any) is added after the speaker style, see section 3.

### John McPain (`mcpain`) - 33 lines

| Event | Id | Text | Line style |
|---|---|---|---|
| select | `select_1` | Fine. I'm up. |  |
| select | `select_2` | Wake me when it's over. |  |
| select | `select_3` | Has anyone seen my shoes? |  |
| intro | `intro_1` | Of course it's me again. |  |
| intro | `intro_2` | I was supposed to be on vacation. |  |
| intro | `intro_3` | Just another worst day ever. |  |
| attack | `attack_1` | Take that. |  |
| attack | `attack_2` | Outta my way! |  |
| attack | `attack_3` | Ow, my knuckles! |  |
| special | `special_1` | Duct tape fixes everything. |  |
| special | `special_2` | Into the vents. Again. |  |
| special | `special_3` | Office chair express, coming through! |  |
| hurt | `hurt_1` | Ow! Right on the toes! |  |
| hurt | `hurt_2` | Yep. That's about right. |  |
| nearmiss | `nearmiss_1` | Whoa! Watch the feet! |  |
| nearmiss | `nearmiss_2` | Missed me. Barely. |  |
| ko | `ko_1` | Go lie down. I'm jealous. |  |
| ko | `ko_2` | Nap time. Lucky you. |  |
| victory | `victory_1` | I won? Great. Can I sleep now? |  |
| victory | `victory_2` | Somebody owes me new socks. |  |
| victory | `victory_3` | Yay. Woo. I'm going home. |  |
| defeat | `defeat_1` | Yeah. That tracks. |  |
| defeat | `defeat_2` | Worst day. Still going. |  |
| pickup | `pickup_1` | Ooh. Is that coffee? |  |
| pickup | `pickup_2` | Finally, something goes right. |  |
| taunt | `taunt_1` | You call that a bad day? |  |
| taunt | `taunt_2` | I've been hit by worse. Today. |  |
| laugh | `laugh_1` | Heh. &lt;chuckle&gt; Figures. | short, tired chuckle |
| grunt | `grunt_1` | &lt;grunt&gt; Hnf! | effortful |
| grunt | `grunt_2` | &lt;groan&gt; Ugh, my back. | aching |
| battlecry | `battlecry_1` | &lt;shout&gt; Here goes nothing! | reluctant but loud |
| surprise | `surprise_1` | &lt;gasp&gt; Oh, come on! | startled, exasperated |
| cheer | `cheer_1` | Hey! &lt;laugh&gt; It actually worked! | genuinely surprised joy |

### Jungle Governator (`governator`) - 33 lines

| Event | Id | Text | Line style |
|---|---|---|---|
| select | `select_1` | I accept the nomination! |  |
| select | `select_2` | Vote for muscles. |  |
| select | `select_3` | The people have chosen. Me. |  |
| intro | `intro_1` | Ladies and gentlemen. And mud. |  |
| intro | `intro_2` | My campaign promise: pain. |  |
| intro | `intro_3` | This jungle needs a strong leader. |  |
| attack | `attack_1` | Veto! |  |
| attack | `attack_2` | Motion denied! |  |
| attack | `attack_3` | Order! |  |
| special | `special_1` | The Veto is spinning up! |  |
| special | `special_2` | Filibuster time! |  |
| special | `special_3` | Into the mud. Like politics. |  |
| hurt | `hurt_1` | Ow! A scandal! |  |
| hurt | `hurt_2` | That is unconstitutional! |  |
| nearmiss | `nearmiss_1` | You missed. Like my opponents. |  |
| nearmiss | `nearmiss_2` | Too slow, like paperwork. |  |
| ko | `ko_1` | Your term is over. |  |
| ko | `ko_2` | You are impeached! |  |
| victory | `victory_1` | A landslide victory! |  |
| victory | `victory_2` | Thank you, thank you. More mud! |  |
| victory | `victory_3` | Four more rounds! |  |
| defeat | `defeat_1` | I demand a recount! |  |
| defeat | `defeat_2` | I will run again. Slowly. |  |
| pickup | `pickup_1` | A campaign donation! |  |
| pickup | `pickup_2` | For the people. Mostly me. |  |
| taunt | `taunt_1` | Your muscles need a stimulus package. |  |
| taunt | `taunt_2` | Is that your best? Sad budget. |  |
| laugh | `laugh_1` | Ha. Ha. &lt;laugh&gt; HA! | slow, booming belly laugh |
| grunt | `grunt_1` | &lt;grunt&gt; Hnnngh! | heavy lifting |
| grunt | `grunt_2` | &lt;grr&gt; Mud in my eye! | annoyed |
| battlecry | `battlecry_1` | &lt;shout&gt; For the jungle! | huge rally shout |
| surprise | `surprise_1` | &lt;gasp&gt; A recount?! | shocked |
| cheer | `cheer_1` | &lt;cheer&gt; Victory for the people! | victory speech |

### Runaway Bride (`bride`) - 33 lines

| Event | Id | Text | Line style |
|---|---|---|---|
| select | `select_1` | Not today, darling. |  |
| select | `select_2` | Somebody hold my veil. |  |
| select | `select_3` | The wedding is OFF. |  |
| intro | `intro_1` | I paid for this venue! |  |
| intro | `intro_2` | Who invited all of you? |  |
| intro | `intro_3` | Right. Let's get this ruined. |  |
| attack | `attack_1` | Hands off! |  |
| attack | `attack_2` | Rude! |  |
| attack | `attack_3` | Shoo! |  |
| special | `special_1` | Bouquet toss! Catch, darling! |  |
| special | `special_2` | Something borrowed! |  |
| special | `special_3` | Time to cut the cake! |  |
| hurt | `hurt_1` | My dress! It was rented! |  |
| hurt | `hurt_2` | Ow! That's coming out of your gift! |  |
| nearmiss | `nearmiss_1` | Not the hair, darling! |  |
| nearmiss | `nearmiss_2` | How dare you almost! |  |
| ko | `ko_1` | You're uninvited. |  |
| ko | `ko_2` | Back to the reception, darling. |  |
| victory | `victory_1` | Best day of my life. Finally. |  |
| victory | `victory_2` | I said yes. To winning. |  |
| victory | `victory_3` | Thank you all for coming. Now leave. |  |
| defeat | `defeat_1` | This is worse than the rehearsal. |  |
| defeat | `defeat_2` | I want my deposit back. |  |
| pickup | `pickup_1` | Ooh, a gift! Lovely. |  |
| pickup | `pickup_2` | Finally, a registry item. |  |
| taunt | `taunt_1` | Was that your best, darling? Adorable. |  |
| taunt | `taunt_2` | I've survived worse in-laws. |  |
| laugh | `laugh_1` | Ha! &lt;laugh&gt; Oh, darling, no. | mocking, posh laugh |
| grunt | `grunt_1` | &lt;grunt&gt; Unhand me! | struggling |
| grunt | `grunt_2` | &lt;argh&gt; My veil! | furious |
| battlecry | `battlecry_1` | &lt;shriek&gt; Here comes the bride! | furious war shriek |
| surprise | `surprise_1` | &lt;gasp&gt; Oh, you did NOT. | scandalised |
| cheer | `cheer_1` | &lt;cheer&gt; Cake for everyone! | manic joy |

### DeadFool (`deadfool`) - 33 lines

| Event | Id | Text | Line style |
|---|---|---|---|
| select | `select_1` | Pick me! Everyone else is boring. |  |
| select | `select_2` | Oh hi! Yes, you, with the controller. |  |
| select | `select_3` | Great choice. Very sophisticated. |  |
| intro | `intro_1` | Is this thing recording? |  |
| intro | `intro_2` | Previously, on DeadFool... |  |
| intro | `intro_3` | Welcome to my game. Others are also here. |  |
| attack | `attack_1` | Bonk! |  |
| attack | `attack_2` | Squeak! |  |
| attack | `attack_3` | Boop! |  |
| special | `special_1` | Rubber chicken! Comes back, like me. |  |
| special | `special_2` | Banana! Classic. |  |
| special | `special_3` | Plot armor, baby! |  |
| hurt | `hurt_1` | Ow! I felt that in my sequel. |  |
| hurt | `hurt_2` | Hey! I'm the main character! |  |
| nearmiss | `nearmiss_1` | Missed! The writers love me. |  |
| nearmiss | `nearmiss_2` | Ooh, so close. Do it again. |  |
| ko | `ko_1` | And scene! |  |
| ko | `ko_2` | Cut! That's a wrap on you. |  |
| victory | `victory_1` | Roll credits! Stay for the bonus scene. |  |
| victory | `victory_2` | Thank you, I'll be here all week. |  |
| victory | `victory_3` | Was there ever any doubt? Yes. |  |
| defeat | `defeat_1` | I meant to do that. For comedy. |  |
| defeat | `defeat_2` | This is a twist. A bad one. |  |
| pickup | `pickup_1` | Loot! Shiny loot! |  |
| pickup | `pickup_2` | Oh, a power-up. Very on the nose. |  |
| taunt | `taunt_1` | Hey, folks, watch this one fail. |  |
| taunt | `taunt_2` | Is it hot in here, or am I winning? |  |
| laugh | `laugh_1` | Heh heh! &lt;giggle&gt; Classic me. | smug giggle |
| grunt | `grunt_1` | &lt;grunt&gt; Ow, ow, ow! | comic pain |
| grunt | `grunt_2` | &lt;groan&gt; Not the face! | whiny |
| battlecry | `battlecry_1` | &lt;shout&gt; Confetti time! | gleeful |
| surprise | `surprise_1` | &lt;gasp&gt; Plot twist! | mock-shocked |
| cheer | `cheer_1` | &lt;cheer&gt; Wooo! Merch sales! | over-the-top |

### Tuxinator (`tuxinator`) - 33 lines

| Event | Id | Text | Line style |
|---|---|---|---|
| select | `select_1` | Access granted. |  |
| select | `select_2` | I use Arch, by the way. |  |
| select | `select_3` | Booting up. Fully. |  |
| intro | `intro_1` | Time to upgrade your kernel. |  |
| intro | `intro_2` | Root privileges loaded. |  |
| intro | `intro_3` | All systems open source. |  |
| attack | `attack_1` | Permission denied! |  |
| attack | `attack_2` | Kill dash nine! |  |
| attack | `attack_3` | Control C! |  |
| special | `special_1` | Sudo punch! |  |
| special | `special_2` | Kernel panic! |  |
| special | `special_3` | Root access acquired. |  |
| hurt | `hurt_1` | Segmentation fault! |  |
| hurt | `hurt_2` | Minor bug. Patching. |  |
| nearmiss | `nearmiss_1` | Missed. Your aim needs a patch. |  |
| nearmiss | `nearmiss_2` | Exception handled. |  |
| ko | `ko_1` | Your process has been terminated! |  |
| ko | `ko_2` | Uninstalling you. |  |
| victory | `victory_1` | Compiled successfully. |  |
| victory | `victory_2` | Uptime: forever. |  |
| victory | `victory_3` | Free as in freedom. And winning. |  |
| defeat | `defeat_1` | I don't crash. I reboot. |  |
| defeat | `defeat_2` | Rolling back to last stable version. |  |
| pickup | `pickup_1` | Package installed. |  |
| pickup | `pickup_2` | Fish. Excellent dependency. |  |
| taunt | `taunt_1` | Have you tried turning yourself off? |  |
| taunt | `taunt_2` | Your code has no comments. |  |
| laugh | `laugh_1` | Heh heh. &lt;chuckle&gt; Command not found. | deep, dry chuckle |
| grunt | `grunt_1` | &lt;grunt&gt; Hnn. | short, low |
| grunt | `grunt_2` | &lt;grunt&gt; Recompiling. | strained |
| battlecry | `battlecry_1` | &lt;shout&gt; Pushing to production! | deep, powerful |
| surprise | `surprise_1` | &lt;gasp&gt; Unexpected token! | deep, startled |
| cheer | `cheer_1` | &lt;cheer&gt; Build passed! | calm pride |

### Lone Wolfgang (`wolfgang`) - 33 lines

| Event | Id | Text | Line style |
|---|---|---|---|
| select | `select_1` | The maestro has arrived! |  |
| select | `select_2` | Prepare for a ravishing performance. |  |
| select | `select_3` | One man. One orchestra. No rehearsal. |  |
| intro | `intro_1` | Tonight's program: your defeat, in C minor. |  |
| intro | `intro_2` | Silence, please. The concert begins. |  |
| intro | `intro_3` | I composed this battle myself. |  |
| attack | `attack_1` | Forte! |  |
| attack | `attack_2` | Staccato! |  |
| attack | `attack_3` | Brrravo! |  |
| special | `special_1` | Explosive Sonata! |  |
| special | `special_2` | Allegro! Allegro! |  |
| special | `special_3` | Encore! Tick, tock, boom! |  |
| hurt | `hurt_1` | Philistine! |  |
| hurt | `hurt_2` | Ow! You struck a wrong note! |  |
| nearmiss | `nearmiss_1` | Off-key! You missed! |  |
| nearmiss | `nearmiss_2` | Ha! Not even in tempo. |  |
| ko | `ko_1` | Your solo is over. |  |
| ko | `ko_2` | Exit, stage left! |  |
| victory | `victory_1` | Brrravo! Brrravo! Thank you! |  |
| victory | `victory_2` | Flowers may be thrown now. |  |
| victory | `victory_3` | A masterpiece. As usual. |  |
| defeat | `defeat_1` | The critics were cruel tonight. |  |
| defeat | `defeat_2` | Cancel the tour. |  |
| pickup | `pickup_1` | Ah, a new instrument! |  |
| pickup | `pickup_2` | The audience sends gifts! |  |
| taunt | `taunt_1` | Your rhythm is a tragedy. |  |
| taunt | `taunt_2` | You fight like a kazoo. |  |
| laugh | `laugh_1` | Ah-ha-ha! &lt;laugh&gt; Magnifico! | grand, theatrical laugh |
| grunt | `grunt_1` | &lt;grunt&gt; Fortissimo! | straining |
| grunt | `grunt_2` | &lt;argh&gt; My wig! | outraged |
| battlecry | `battlecry_1` | &lt;shout&gt; Crrrescendo! | soaring |
| surprise | `surprise_1` | &lt;gasp&gt; A wrong note?! | horrified |
| cheer | `cheer_1` | &lt;cheer&gt; Standing ovation! | triumphant |

### Master Wu-Hoo (`wuhoo`) - 33 lines

| Event | Id | Text | Line style |
|---|---|---|---|
| select | `select_1` | Hee hee! Party time! |  |
| select | `select_2` | Old, small, very dangerous! |  |
| select | `select_3` | Master Wu-Hoo is ready! Snacks? |  |
| intro | `intro_1` | Patience, students. Then... WU-HOO! |  |
| intro | `intro_2` | I am very old. Very bouncy. |  |
| intro | `intro_3` | Today's lesson: ouch. |  |
| attack | `attack_1` | Hi-yah! |  |
| attack | `attack_2` | Wu! |  |
| attack | `attack_3` | Hoo! |  |
| special | `special_1` | Chi-Yah! |  |
| special | `special_2` | Hundred slaps! Count them! |  |
| special | `special_3` | Beard whirl! Hee hee! |  |
| hurt | `hurt_1` | Oh! My old bones! |  |
| hurt | `hurt_2` | Ouch! Respect your elders! |  |
| nearmiss | `nearmiss_1` | Too slow! Hee hee! |  |
| nearmiss | `nearmiss_2` | Wise man ducks! |  |
| ko | `ko_1` | Lesson over! Take a nap! |  |
| ko | `ko_2` | Class dismissed! |  |
| victory | `victory_1` | WU-HOO! Party time! |  |
| victory | `victory_2` | Small man, big win! Hee hee! |  |
| victory | `victory_3` | Cake! Who brought cake? |  |
| defeat | `defeat_1` | Hmm. Good lesson. For me. |  |
| defeat | `defeat_2` | Time for nap anyway. |  |
| pickup | `pickup_1` | Ooh! Shiny! Mine! |  |
| pickup | `pickup_2` | A present! For me? |  |
| taunt | `taunt_1` | Your kung fu is very decaf. |  |
| taunt | `taunt_2` | Even my beard is faster. |  |
| laugh | `laugh_1` | Hee hee hee! &lt;giggle&gt; | high, delighted giggle |
| grunt | `grunt_1` | &lt;grunt&gt; Hee-yup! | tiny effort |
| grunt | `grunt_2` | &lt;grunt&gt; Hnng, my knees! | creaky |
| battlecry | `battlecry_1` | &lt;shout&gt; WU-HOOOO! | sudden, huge shout |
| surprise | `surprise_1` | &lt;gasp&gt; Ooh! Surprise party? | delighted |
| cheer | `cheer_1` | &lt;cheer&gt; Wu-hoo! Wu-hoo! | bouncing with joy |

### The Germinator (`germinator`) - 33 lines

| Event | Id | Text | Line style |
|---|---|---|---|
| select | `select_1` | Germinator online. Please wash your hands. |  |
| select | `select_2` | Cleanliness protocol engaged. |  |
| select | `select_3` | Hello. You are all very dirty. |  |
| intro | `intro_1` | Scanning arena. Contamination: extreme. |  |
| intro | `intro_2` | Please remain still while I disinfect you. |  |
| intro | `intro_3` | I came from the future. It is spotless. |  |
| attack | `attack_1` | Scrub. |  |
| attack | `attack_2` | Sanitize. |  |
| attack | `attack_3` | Rinse. |  |
| special | `special_1` | Sanitizer spray. Hold your breath. |  |
| special | `special_2` | Caution. Wet floor. |  |
| special | `special_3` | Quarantine bubble activated. |  |
| hurt | `hurt_1` | Contamination detected. |  |
| hurt | `hurt_2` | Ouch. You have sticky hands. |  |
| nearmiss | `nearmiss_1` | Near contact. Disgusting. |  |
| nearmiss | `nearmiss_2` | Evasion successful. Germs avoided. |  |
| ko | `ko_1` | Target sanitized. Thank you. |  |
| ko | `ko_2` | Ninety-nine point nine percent eliminated. |  |
| victory | `victory_1` | Arena sterilized. Have a clean day. |  |
| victory | `victory_2` | Mission complete. Mopping up. |  |
| victory | `victory_3` | Victory. Now everyone gargle. |  |
| defeat | `defeat_1` | System error. Too many germs. |  |
| defeat | `defeat_2` | I require a hot rinse cycle. |  |
| pickup | `pickup_1` | Fresh soap acquired. |  |
| pickup | `pickup_2` | Item sanitized. Collecting. |  |
| taunt | `taunt_1` | Did you wash behind your ears? |  |
| taunt | `taunt_2` | Your germs have germs. |  |
| laugh | `laugh_1` | Ha. Ha. &lt;chuckle&gt; That was hygienic. | flat, mechanical laugh |
| grunt | `grunt_1` | &lt;grunt&gt; Spill detected. | flat strain |
| grunt | `grunt_2` | &lt;grunt&gt; Unit damaged. | flat |
| battlecry | `battlecry_1` | &lt;shout&gt; Initiating deep clean! | loud but still flat |
| surprise | `surprise_1` | &lt;gasp&gt; Unwashed hands detected! | alarmed machine |
| cheer | `cheer_1` | &lt;cheer&gt; Sparkling clean! | polite enthusiasm |

### Ripsaw Riley (`riley`) - 33 lines

| Event | Id | Text | Line style |
|---|---|---|---|
| select | `select_1` | Fine. I'll fix this too. |  |
| select | `select_2` | Riley. Mechanic. Not a hero. |  |
| select | `select_3` | Hand me a wrench. |  |
| intro | `intro_1` | Who broke the ship this time? |  |
| intro | `intro_2` | Let's clock in. |  |
| intro | `intro_3` | Twelve-hour shift. Let's go. |  |
| attack | `attack_1` | Move! |  |
| attack | `attack_2` | Lifting! |  |
| attack | `attack_3` | Wrench time! |  |
| special | `special_1` | Forklift! Up you go! |  |
| special | `special_2` | Blowtorch. Stand back. |  |
| special | `special_3` | Airlock's opening. Hold on to something. |  |
| hurt | `hurt_1` | Ow! That's a safety violation! |  |
| hurt | `hurt_2` | That's going in my report. |  |
| nearmiss | `nearmiss_1` | Close one. Too close. |  |
| nearmiss | `nearmiss_2` | Nope. Not today, space bug. |  |
| ko | `ko_1` | And you're scrap. |  |
| ko | `ko_2` | Filed under: broken. |  |
| victory | `victory_1` | Job done. Overtime, please. |  |
| victory | `victory_2` | Fixed it. Again. |  |
| victory | `victory_3` | Somebody clean this up. Not me. |  |
| defeat | `defeat_1` | Ugh. Needs a new part. |  |
| defeat | `defeat_2` | I'm putting in for a transfer. |  |
| pickup | `pickup_1` | Spare parts! Nice. |  |
| pickup | `pickup_2` | Ooh, duct tape. Wait, wrong hero. |  |
| taunt | `taunt_1` | My loader hits harder than you. |  |
| taunt | `taunt_2` | You call that maintenance? |  |
| laugh | `laugh_1` | Hah! &lt;laugh&gt; Rookie. | short, gruff laugh |
| grunt | `grunt_1` | &lt;grunt&gt; Heavy! | lifting |
| grunt | `grunt_2` | &lt;grunt&gt; Stuck again. | annoyed effort |
| battlecry | `battlecry_1` | &lt;shout&gt; Clock's ticking, let's go! | gruff shout |
| surprise | `surprise_1` | &lt;gasp&gt; What's that noise in the vents? | wary |
| cheer | `cheer_1` | &lt;cheer&gt; Shift's over! | relieved |

### Montana Bones (`bones`) - 33 lines

| Event | Id | Text | Line style |
|---|---|---|---|
| select | `select_1` | Class is in session. |  |
| select | `select_2` | Professor Bones, at your service. |  |
| select | `select_3` | Right. Mind the traps, everyone. |  |
| intro | `intro_1` | Today's lecture: surviving. Take notes. |  |
| intro | `intro_2` | Ah, a ruin! Splendid! |  |
| intro | `intro_3` | Don't touch anything. It's cursed. |  |
| attack | `attack_1` | Crack! |  |
| attack | `attack_2` | Tally-ho! |  |
| attack | `attack_3` | Have at you! |  |
| special | `special_1` | Whip crack! |  |
| special | `special_2` | Boulder! Run, students! |  |
| special | `special_3` | I've got a bone to pick! |  |
| hurt | `hurt_1` | Ow! My tibia! |  |
| hurt | `hurt_2` | Careful, I'm a priceless artifact! |  |
| nearmiss | `nearmiss_1` | Missed me by a femur. |  |
| nearmiss | `nearmiss_2` | Ha! Too old to hit. |  |
| ko | `ko_1` | Fascinating. You're fossilized. |  |
| ko | `ko_2` | File that under extinct. |  |
| victory | `victory_1` | A-plus for me! |  |
| victory | `victory_2` | History will remember this. I'll see to it. |  |
| victory | `victory_3` | Rattling good show! |  |
| defeat | `defeat_1` | Oh dear. I've fallen apart. |  |
| defeat | `defeat_2` | Pop quiz failed. |  |
| pickup | `pickup_1` | A relic! Into the satchel. |  |
| pickup | `pickup_2` | Ooh, ancient and shiny. |  |
| taunt | `taunt_1` | No body, and I'm still winning. |  |
| taunt | `taunt_2` | Do your homework, student. |  |
| laugh | `laugh_1` | Heh heh heh! &lt;laugh&gt; Rattling! | dry, rattly laugh |
| grunt | `grunt_1` | &lt;grunt&gt; My spine! | creaky effort |
| grunt | `grunt_2` | &lt;grunt&gt; Creak! | stiff |
| battlecry | `battlecry_1` | &lt;shout&gt; For science and history! | rousing |
| surprise | `surprise_1` | &lt;gasp&gt; Good heavens, a trap! | startled |
| cheer | `cheer_1` | &lt;cheer&gt; Eureka! | scholarly joy |

### Agent Double-Oh-No (`ohno`) - 33 lines

| Event | Id | Text | Line style |
|---|---|---|---|
| select | `select_1` | Licence to spill, at your service. |  |
| select | `select_2` | Charmed. Mind the drink. |  |
| select | `select_3` | Agent Double-Oh-No, reporting. Oops. |  |
| intro | `intro_1` | Mission briefing: don't spill anything. |  |
| intro | `intro_2` | I have a gadget for this. Somewhere. |  |
| intro | `intro_3` | Smooth entrance... ow, doorframe. |  |
| attack | `attack_1` | Pardon! |  |
| attack | `attack_2` | Oops! |  |
| attack | `attack_3` | Terribly sorry! |  |
| special | `special_1` | Exploding pen! Don't click it! |  |
| special | `special_2` | Ejector seat! Wrong button! |  |
| special | `special_3` | Oil slick. Mind your step. |  |
| hurt | `hurt_1` | Oh no. Not the jacket! |  |
| hurt | `hurt_2` | Ah. That was my good side. |  |
| nearmiss | `nearmiss_1` | Smoothly dodged. Mostly. |  |
| nearmiss | `nearmiss_2` | Oh no, oh no... oh, missed. |  |
| ko | `ko_1` | Consider yourself debriefed. |  |
| ko | `ko_2` | Mission accomplished. Accidentally. |  |
| victory | `victory_1` | As planned. Roughly. |  |
| victory | `victory_2` | Another flawless mission. Ignore the fire. |  |
| victory | `victory_3` | Charming, wasn't I? |  |
| defeat | `defeat_1` | Oh no. Oh no no no. |  |
| defeat | `defeat_2` | Headquarters will be furious. |  |
| pickup | `pickup_1` | Ah, a new gadget! |  |
| pickup | `pickup_2` | Ooh, what does this button do? |  |
| taunt | `taunt_1` | Your tie is crooked. Mine is on fire. |  |
| taunt | `taunt_2` | Try being smooth. It's hard. |  |
| laugh | `laugh_1` | Ha ha! &lt;chuckle&gt; How embarrassing. | awkward, suave chuckle |
| grunt | `grunt_1` | &lt;grunt&gt; Bother. | polite effort |
| grunt | `grunt_2` | &lt;groan&gt; Oh, my cufflinks. | pained |
| battlecry | `battlecry_1` | &lt;shout&gt; For crown, country, and dry cleaning! | gallant |
| surprise | `surprise_1` | &lt;gasp&gt; Oh no! | flustered |
| cheer | `cheer_1` | &lt;cheer&gt; Smashing! Simply smashing! | delighted |

### Mad Maxine (`maxine`) - 33 lines

| Event | Id | Text | Line style |
|---|---|---|---|
| select | `select_1` | Let's get loud! |  |
| select | `select_2` | Fuel's full, mate! Let's ride! |  |
| select | `select_3` | Maxine's here! Hide the spare parts! |  |
| intro | `intro_1` | Scrapyard rules, mates! There are none! |  |
| intro | `intro_2` | Smell that? Petrol and victory! |  |
| intro | `intro_3` | Who wants a lift? Kidding! Out of my way! |  |
| attack | `attack_1` | Oi! |  |
| attack | `attack_2` | Wham! |  |
| attack | `attack_3` | Get wrenched! |  |
| special | `special_1` | Road rage! |  |
| special | `special_2` | Nitro! Hold on to your eyebrows! |  |
| special | `special_3` | Hubcap incoming! |  |
| hurt | `hurt_1` | Oi! That's me good leg! |  |
| hurt | `hurt_2` | Ha! That tickled! Ow. |  |
| nearmiss | `nearmiss_1` | Missed me, mate! |  |
| nearmiss | `nearmiss_2` | Ha! Too fast! |  |
| ko | `ko_1` | Scrapped! |  |
| ko | `ko_2` | Off to the junkyard! |  |
| victory | `victory_1` | Ha ha! Burnout lap! |  |
| victory | `victory_2` | Queen of the scrapyard! |  |
| victory | `victory_3` | Somebody fetch me a trophy. And a hose. |  |
| defeat | `defeat_1` | Ran out of fuel, didn't I? |  |
| defeat | `defeat_2` | Ah, bent me wrench. |  |
| pickup | `pickup_1` | Ooh! Shiny junk! |  |
| pickup | `pickup_2` | That's going on the car! |  |
| taunt | `taunt_1` | Is that your top speed? Cute! |  |
| taunt | `taunt_2` | My nan's ute is faster! |  |
| laugh | `laugh_1` | Ha ha ha! &lt;laughter&gt; Brilliant! | big raspy laugh |
| grunt | `grunt_1` | &lt;grunt&gt; Oof! | rough |
| grunt | `grunt_2` | &lt;grr&gt; Stupid gearbox! | frustrated |
| battlecry | `battlecry_1` | &lt;shout&gt; Full throttle! | wild |
| surprise | `surprise_1` | &lt;gasp&gt; Strewth! | startled |
| cheer | `cheer_1` | &lt;cheer&gt; Wahoo! Ripper! | loud joy |

### The Chosen Juan (`juan`) - 33 lines

| Event | Id | Text | Line style |
|---|---|---|---|
| select | `select_1` | Maybe I am the one. |  |
| select | `select_2` | The code chose me. Probably. |  |
| select | `select_3` | Hola. I have seen this choice before. |  |
| intro | `intro_1` | Everything is code, amigo. |  |
| intro | `intro_2` | I dreamed this match. I won. Maybe. |  |
| intro | `intro_3` | Breathe. See the numbers. |  |
| attack | `attack_1` | Glitch. |  |
| attack | `attack_2` | Lag. |  |
| attack | `attack_3` | Skip. |  |
| special | `special_1` | Glitch shot. |  |
| special | `special_2` | Deja vu, amigo. |  |
| special | `special_3` | I lean back. Gently. |  |
| hurt | `hurt_1` | Ay! A bug in the code. |  |
| hurt | `hurt_2` | That... was not in the prophecy. |  |
| nearmiss | `nearmiss_1` | I saw it coming. Slowly. |  |
| nearmiss | `nearmiss_2` | Too slow, amigo. Lag. |  |
| ko | `ko_1` | Disconnected. |  |
| ko | `ko_2` | Your signal is lost, amigo. |  |
| victory | `victory_1` | It was written. In code. |  |
| victory | `victory_2` | I am the one. Today. |  |
| victory | `victory_3` | Gracias. The prophecy was correct. |  |
| defeat | `defeat_1` | Perhaps I am not the one. |  |
| defeat | `defeat_2` | Restarting the simulation. |  |
| pickup | `pickup_1` | Ah, a download. |  |
| pickup | `pickup_2` | The universe provides. |  |
| taunt | `taunt_1` | Your moves have lag, amigo. |  |
| taunt | `taunt_2` | Have you tried believing? |  |
| laugh | `laugh_1` | Heh. &lt;chuckle&gt; Interesting. | soft, knowing chuckle |
| grunt | `grunt_1` | &lt;grunt&gt; Buffering. | soft strain |
| grunt | `grunt_2` | &lt;grunt&gt; Ay. | quiet |
| battlecry | `battlecry_1` | &lt;shout&gt; Wake up! | calm voice suddenly loud |
| surprise | `surprise_1` | &lt;gasp&gt; This... I did not foresee. | hushed |
| cheer | `cheer_1` | &lt;cheer&gt; Ole! Upload complete! | warm |

### Baba Yeti (`yeti`) - 33 lines

| Event | Id | Text | Line style |
|---|---|---|---|
| select | `select_1` | Yes. |  |
| select | `select_2` | I have contract. |  |
| select | `select_3` | Puppy is safe. We go. |  |
| intro | `intro_1` | I am here for work. |  |
| intro | `intro_2` | Nothing personal. Is job. |  |
| intro | `intro_3` | Quiet. I am working. |  |
| attack | `attack_1` | Hm. |  |
| attack | `attack_2` | Snow. |  |
| attack | `attack_3` | Done. |  |
| special | `special_1` | Snowball contract. |  |
| special | `special_2` | Avalanche. |  |
| special | `special_3` | Cold stare. |  |
| hurt | `hurt_1` | Hm. This is rude. |  |
| hurt | `hurt_2` | You hit my suit. |  |
| nearmiss | `nearmiss_1` | No. |  |
| nearmiss | `nearmiss_2` | Close. Not close enough. |  |
| ko | `ko_1` | Contract complete. |  |
| ko | `ko_2` | Paperwork done. |  |
| victory | `victory_1` | Job finished. Now, puppy time. |  |
| victory | `victory_2` | I said I would win. I win. |  |
| victory | `victory_3` | Good. Now I nap in snow. |  |
| defeat | `defeat_1` | Hm. Bad day at office. |  |
| defeat | `defeat_2` | Puppy will be disappointed. |  |
| pickup | `pickup_1` | Useful. |  |
| pickup | `pickup_2` | I take this. |  |
| taunt | `taunt_1` | You are very small. Like snowflake. |  |
| taunt | `taunt_2` | Shh. Puppy is sleeping. |  |
| laugh | `laugh_1` | Heh. &lt;chuckle&gt; Funny. | one deep, slow chuckle |
| grunt | `grunt_1` | &lt;grunt&gt; Hm. | deep, low |
| grunt | `grunt_2` | &lt;growl&gt; Grr. | deep growl |
| battlecry | `battlecry_1` | &lt;growl&gt; I am coming. | deep, rising growl |
| surprise | `surprise_1` | &lt;gasp&gt; Who touched puppy? | deep, alarmed |
| cheer | `cheer_1` | &lt;cheer&gt; Yes. Good. | deep, quietly pleased |

### RoboChop (`robochop`) - 33 lines

| Event | Id | Text | Line style |
|---|---|---|---|
| select | `select_1` | Unit RoboChop. Reporting for duty. |  |
| select | `select_2` | Law and karate. Engaged. |  |
| select | `select_3` | Badge scanned. Fists ready. |  |
| intro | `intro_1` | You have the right to remain chopped. |  |
| intro | `intro_2` | Citizens, please stand back. |  |
| intro | `intro_3` | This area is under karate law. |  |
| attack | `attack_1` | Chop! |  |
| attack | `attack_2` | Halt! |  |
| attack | `attack_3` | Hi-yah, citizen! |  |
| special | `special_1` | Taser dart. Comply. |  |
| special | `special_2` | Board breaker! |  |
| special | `special_3` | Riot wall deployed. |  |
| hurt | `hurt_1` | Assault on an officer. Noted. |  |
| hurt | `hurt_2` | Armor integrity: dropping. |  |
| nearmiss | `nearmiss_1` | Threat evaded. |  |
| nearmiss | `nearmiss_2` | Warning shot. Noted. |  |
| ko | `ko_1` | Suspect apprehended. |  |
| ko | `ko_2` | Case closed. |  |
| victory | `victory_1` | Justice served. Extra crispy. |  |
| victory | `victory_2` | Report filed. Victory confirmed. |  |
| victory | `victory_3` | Peace restored. Karate complete. |  |
| defeat | `defeat_1` | Requesting backup. |  |
| defeat | `defeat_2` | Officer down. Paperwork pending. |  |
| pickup | `pickup_1` | Evidence collected. |  |
| pickup | `pickup_2` | Upgrade approved. |  |
| taunt | `taunt_1` | Your form is illegal. |  |
| taunt | `taunt_2` | That move requires a permit. |  |
| laugh | `laugh_1` | Ha. Ha. Ha. &lt;laugh&gt; Laughter approved. | mechanical laugh |
| grunt | `grunt_1` | &lt;grunt&gt; Servo jam. | strained |
| grunt | `grunt_2` | &lt;grunt&gt; Hnng. | short |
| battlecry | `battlecry_1` | &lt;shout&gt; Freeze, in the name of karate! | commanding |
| surprise | `surprise_1` | &lt;gasp&gt; Unauthorized surprise! | alarmed |
| cheer | `cheer_1` | &lt;cheer&gt; Justice! Hooray! | official celebration |

### Ian the Barber-ian (`ian`) - 33 lines

| Event | Id | Text | Line style |
|---|---|---|---|
| select | `select_1` | Who's next for a trim? |  |
| select | `select_2` | Ian's open for business! |  |
| select | `select_3` | Sit down, I'll take a wee bit off. |  |
| intro | `intro_1` | Lovely day for a haircut! |  |
| intro | `intro_2` | I see split ends everywhere! |  |
| intro | `intro_3` | Right, lads and lasses. Who's first? |  |
| attack | `attack_1` | Snip! |  |
| attack | `attack_2` | Trim! |  |
| attack | `attack_3` | Off the top! |  |
| special | `special_1` | The big snip! |  |
| special | `special_2` | Blow dry! Hold onto your wig! |  |
| special | `special_3` | Close shave, coming through! |  |
| hurt | `hurt_1` | Ow! Mind the beard! |  |
| hurt | `hurt_2` | Och! Not the hair! |  |
| nearmiss | `nearmiss_1` | Ooh! Nearly parted my hair! |  |
| nearmiss | `nearmiss_2` | Whoa! Nearly trimmed my ears! |  |
| ko | `ko_1` | Looking sharp! Now lie down. |  |
| ko | `ko_2` | There. Short back and sides. |  |
| victory | `victory_1` | Another masterpiece! Tips appreciated! |  |
| victory | `victory_2` | Everyone gets a free trim! |  |
| victory | `victory_3` | Who looks fabulous? Me! |  |
| defeat | `defeat_1` | Ach, a bad hair day. |  |
| defeat | `defeat_2` | Well. I'll sweep up. |  |
| pickup | `pickup_1` | Ooh! A fresh comb! |  |
| pickup | `pickup_2` | Lovely, that's going in the kit! |  |
| taunt | `taunt_1` | That fringe needs urgent help! |  |
| taunt | `taunt_2` | Your hair is a crime scene. |  |
| laugh | `laugh_1` | Ha ha ha! &lt;laughter&gt; Grand! | big warm laugh |
| grunt | `grunt_1` | &lt;grunt&gt; Heave! | mighty effort |
| grunt | `grunt_2` | &lt;grunt&gt; Och! | surprised effort |
| battlecry | `battlecry_1` | &lt;shout&gt; Snip snip, here I come! | booming |
| surprise | `surprise_1` | &lt;gasp&gt; Is that a mullet?! | delighted shock |
| cheer | `cheer_1` | &lt;cheer&gt; Haircuts for everyone! | joyful |

### Shhnobi (`shhnobi`) - 33 lines

| Event | Id | Text | Line style |
|---|---|---|---|
| select | `select_1` | Shhh. I'm ready. |  |
| select | `select_2` | Silence. Is. Golden. |  |
| select | `select_3` | Library card, please. |  |
| intro | `intro_1` | This arena has a quiet policy. |  |
| intro | `intro_2` | No talking. No running. Except me. |  |
| intro | `intro_3` | Late fees will be collected. |  |
| attack | `attack_1` | Shh! |  |
| attack | `attack_2` | Hush! |  |
| attack | `attack_3` | Quiet! |  |
| special | `special_1` | Bookmarks. |  |
| special | `special_2` | Silent step. |  |
| special | `special_3` | SHHH! | a sharp, piercing, long shush |
| hurt | `hurt_1` | Ow! Inside voices! |  |
| hurt | `hurt_2` | You bent my spine. |  |
| nearmiss | `nearmiss_1` | Missed. Quietly. |  |
| nearmiss | `nearmiss_2` | Too loud to hit me. |  |
| ko | `ko_1` | Overdue. Returned. |  |
| ko | `ko_2` | Your story ends here. |  |
| victory | `victory_1` | The end. Shhh. |  |
| victory | `victory_2` | Quiet victory. As it should be. |  |
| victory | `victory_3` | Now, everyone. Read a book. |  |
| defeat | `defeat_1` | That was... loud. |  |
| defeat | `defeat_2` | I need a quiet corner. |  |
| pickup | `pickup_1` | A new release! |  |
| pickup | `pickup_2` | Ooh. First edition. |  |
| taunt | `taunt_1` | Your fighting is overdue. |  |
| taunt | `taunt_2` | Use your inside voice. |  |
| laugh | `laugh_1` | Hm hm. &lt;snicker&gt; Shh. That was funny. | stifled whisper laugh |
| grunt | `grunt_1` | &lt;grunt&gt; Hm! | quiet effort |
| grunt | `grunt_2` | &lt;tsk&gt; Tsk! | disapproving |
| battlecry | `battlecry_1` | &lt;whispers&gt; Silence... is... coming. | intense whisper |
| surprise | `surprise_1` | &lt;gasp&gt; Who dog-eared this page?! | whispered outrage |
| cheer | `cheer_1` | &lt;whispers&gt; Yay. Quietly, yay. | whispered joy |

### Gran Hellsing (`gran`) - 33 lines

| Event | Id | Text | Line style |
|---|---|---|---|
| select | `select_1` | Oh, how lovely! Is it my turn? |  |
| select | `select_2` | Gran's here, dearies. |  |
| select | `select_3` | Did everyone eat? Good. Now we fight. | sweet, then low menace on the last three words |
| intro | `intro_1` | I packed snacks. And garlic. |  |
| intro | `intro_2` | Mind your manners, dearies. |  |
| intro | `intro_3` | Oh, I do love a monster hunt. |  |
| attack | `attack_1` | Naughty! |  |
| attack | `attack_2` | Take that, dear! |  |
| attack | `attack_3` | Manners! |  |
| special | `special_1` | Knitting needles, sweetie! |  |
| special | `special_2` | Garlic bomb! Phew! |  |
| special | `special_3` | Into the handbag you go! | sudden low menace |
| hurt | `hurt_1` | Oof! My hip! |  |
| hurt | `hurt_2` | You'll be grounded for that! |  |
| nearmiss | `nearmiss_1` | Missed Granny! Shame. |  |
| nearmiss | `nearmiss_2` | Too slow, sweetheart. |  |
| ko | `ko_1` | Night-night, dearie. |  |
| ko | `ko_2` | Nap time. Granny says so. | sweet but cold |
| victory | `victory_1` | Who wants cookies? Winners only. |  |
| victory | `victory_2` | Granny always wins, dear. |  |
| victory | `victory_3` | Now, give Gran a hug. |  |
| defeat | `defeat_1` | Oh, my knitting's all tangled. |  |
| defeat | `defeat_2` | Well, I'll put the kettle on. |  |
| pickup | `pickup_1` | Ooh, a little treat! |  |
| pickup | `pickup_2` | That's going in the handbag. |  |
| taunt | `taunt_1` | You look peaky, dear. Have some garlic. |  |
| taunt | `taunt_2` | Don't make Granny come over there. | sudden low menace |
| laugh | `laugh_1` | Hee hee! &lt;cackle&gt; Oh, dear me. | sweet giggle turning into a cackle |
| grunt | `grunt_1` | &lt;grunt&gt; Oof, my back. | frail effort |
| grunt | `grunt_2` | &lt;groan&gt; These slippers! | grumbly |
| battlecry | `battlecry_1` | &lt;growl&gt; Granny's ANGRY now! | sudden deep menace |
| surprise | `surprise_1` | &lt;gasp&gt; Oh, my goodness! | sweet shock |
| cheer | `cheer_1` | &lt;cheer&gt; Bingo! | delighted |

### The Creditor (`creditor`) - 33 lines

| Event | Id | Text | Line style |
|---|---|---|---|
| select | `select_1` | Your account is overdue. |  |
| select | `select_2` | The Creditor will see you now. |  |
| select | `select_3` | Let's discuss your balance. |  |
| intro | `intro_1` | I am here to collect. |  |
| intro | `intro_2` | All debts must be paid. In points. |  |
| intro | `intro_3` | Please have your trophies ready. |  |
| attack | `attack_1` | Collected. |  |
| attack | `attack_2` | Payment. |  |
| attack | `attack_3` | Debit! |  |
| special | `special_1` | Stapler cannon. Sign here. |  |
| special | `special_2` | Repo net. Your assets are frozen. |  |
| special | `special_3` | Compound interest. It grows. |  |
| hurt | `hurt_1` | That will cost you. |  |
| hurt | `hurt_2` | Charging you for damages. |  |
| nearmiss | `nearmiss_1` | Missed payment. Noted. |  |
| nearmiss | `nearmiss_2` | Your aim is non-refundable. |  |
| ko | `ko_1` | Account closed. |  |
| ko | `ko_2` | Final notice delivered. |  |
| victory | `victory_1` | Profit secured. |  |
| victory | `victory_2` | Thank you for your business. |  |
| victory | `victory_3` | All accounts settled. Trophy collected. |  |
| defeat | `defeat_1` | Bankrupt. How embarrassing. |  |
| defeat | `defeat_2` | I will file an appeal. |  |
| pickup | `pickup_1` | Asset acquired. |  |
| pickup | `pickup_2` | Deposited. |  |
| taunt | `taunt_1` | Your credit score is tragic. |  |
| taunt | `taunt_2` | Paying in pain? Acceptable. |  |
| laugh | `laugh_1` | Heh heh. &lt;chuckle&gt; Interest rising. | cold, low chuckle |
| grunt | `grunt_1` | &lt;grunt&gt; Click. | cold effort |
| grunt | `grunt_2` | &lt;hiss&gt; Tsss. | alien hiss |
| battlecry | `battlecry_1` | &lt;growl&gt; Payment is DUE! | menacing roar |
| surprise | `surprise_1` | &lt;gasp&gt; A refund?! | appalled |
| cheer | `cheer_1` | &lt;cheer&gt; Quarterly targets met! | cold satisfaction |

### Major Malfunction (`major`) - 33 lines

| Event | Id | Text | Line style |
|---|---|---|---|
| select | `select_1` | Fall in, recruits! |  |
| select | `select_2` | Major Ma-ma-malfunction, reporting! |  |
| select | `select_3` | Atten-SHUN! Arm, stop twitching! |  |
| intro | `intro_1` | Listen up! Today we win! |  |
| intro | `intro_2` | This is NOT a drill! It's a game! |  |
| intro | `intro_3` | I want sweat! I want hustle! I want snacks! |  |
| attack | `attack_1` | HUT! |  |
| attack | `attack_2` | MOVE IT! |  |
| attack | `attack_3` | PUNCH! |  |
| special | `special_1` | GIVE ME TWENTY! |  |
| special | `special_2` | Rocket fist! Come back! |  |
| special | `special_3` | Field strip! Hit the deck! |  |
| hurt | `hurt_1` | OW! Who authorized that?! |  |
| hurt | `hurt_2` | Arm! Reboot! Reboot! |  |
| nearmiss | `nearmiss_1` | Missed me, private! |  |
| nearmiss | `nearmiss_2` | Too slow! Drop and give me ten! |  |
| ko | `ko_1` | Dismissed! |  |
| ko | `ko_2` | Down for the count, soldier! |  |
| victory | `victory_1` | Mission accomplished! At ease! |  |
| victory | `victory_2` | Medal! Pin it on me! Gently! |  |
| victory | `victory_3` | Outstanding! Mostly me! |  |
| defeat | `defeat_1` | Retreat! Strategically! |  |
| defeat | `defeat_2` | This arm is... malfunctioning... | slowing down like a dying battery |
| pickup | `pickup_1` | Supplies! Outstanding! |  |
| pickup | `pickup_2` | Requisition approved! |  |
| taunt | `taunt_1` | You call that a push-up?! |  |
| taunt | `taunt_2` | My toaster fights better than you! |  |
| laugh | `laugh_1` | HA! HA! &lt;laugh&gt; HA! | barked laugh |
| grunt | `grunt_1` | &lt;grunt&gt; HUP! | sharp effort |
| grunt | `grunt_2` | &lt;grunt&gt; Bzzt! Arm! | glitchy |
| battlecry | `battlecry_1` | &lt;shout&gt; CHARGE! Arm, charge! | full volume |
| surprise | `surprise_1` | &lt;gasp&gt; Who moved my whistle?! | outraged |
| cheer | `cheer_1` | &lt;cheer&gt; HOO-RAH! | victory shout |

### Smirk Lazarus (`smirk`) - 33 lines

| Event | Id | Text | Line style |
|---|---|---|---|
| select | `select_1` | I am the role. The role is me. |  |
| select | `select_2` | Is this the scene? I will MAKE it the scene. |  |
| select | `select_3` | Call me Smirk. Or, as zey say... destiny. |  |
| intro | `intro_1` | Roll the cameras. I was born ready. Twice. |  |
| intro | `intro_2` | My motivation? The golden trophy. |  |
| intro | `intro_3` | I prepared for this role for... a whole day. |  |
| attack | `attack_1` | For the ART! |  |
| attack | `attack_2` | Take! Two! |  |
| attack | `attack_3` | Method punch! |  |
| special | `special_1` | Behold! The golden mask! |  |
| special | `special_2` | Slow. Motion. Dive. | slow, breathy, dramatic |
| special | `special_3` | Stay in character! |  |
| victory | `victory_1` | That's a wrap. Hold your applause. |  |
| victory | `victory_2` | Put it on the shelf with the others. |  |
| victory | `victory_3` | A performance for the ages. Mine. |  |
| hurt | `hurt_1` | Cut! Cut! That one was REAL! |  |
| hurt | `hurt_2` | Where is my stunt double?! |  |
| nearmiss | `nearmiss_1` | Close! Dramatically close! |  |
| nearmiss | `nearmiss_2` | Careful! The moustache! |  |
| ko | `ko_1` | And... scene. |  |
| ko | `ko_2` | Exit, stage floor. |  |
| defeat | `defeat_1` | I was robbed. Of the ending. |  |
| defeat | `defeat_2` | Tragic. Beautifully tragic. |  |
| pickup | `pickup_1` | A prop! For me? |  |
| pickup | `pickup_2` | Props department, you spoil me. |  |
| taunt | `taunt_1` | Is that your best take? |  |
| taunt | `taunt_2` | I have seen better acting from a lamp. |  |
| grunt | `grunt_1` | &lt;grunt&gt; Hrrrgh! So dramatic! | effortful, theatrical |
| grunt | `grunt_2` | &lt;groan&gt; Ahh, the pain! The ART! | over-the-top agony |
| laugh | `laugh_1` | Ha! &lt;laugh&gt; Oh, I am good. | theatrical, self-pleased |
| battlecry | `battlecry_1` | &lt;shout&gt; And... ACTION! | full volume, heroic |
| surprise | `surprise_1` | &lt;gasp&gt; That was not in the script! | outraged |
| cheer | `cheer_1` | &lt;cheer&gt; A standing ovation! For me! | delighted |

### Les Bossman (`bossman`) - 33 lines

| Event | Id | Text | Line style |
|---|---|---|---|
| select | `select_1` | Get me my agent, my lawyer and a #@!% sandwich! |  |
| select | `select_2` | I'm here! I'm loud! I'm on the phone! |  |
| select | `select_3` | Who approved this hero? ME! Good! |  |
| intro | `intro_1` | Everybody stop! I am making a decision! |  |
| intro | `intro_2` | Cut the budget! Add explosions! |  |
| intro | `intro_3` | Where's my phone? It's in my hand! Good! |  |
| attack | `attack_1` | Fired! |  |
| attack | `attack_2` | Take a memo! |  |
| attack | `attack_3` | Not on my lot! |  |
| special | `special_1` | Speakerphone! Hear THIS! |  |
| special | `special_2` | Cash! Catch! Do not catch! |  |
| special | `special_3` | You're fired! Out! Gone! |  |
| victory | `victory_1` | Record box office! Mine! All mine! |  |
| victory | `victory_2` | Dance break! Everybody dance! That's an order! |  |
| victory | `victory_3` | I'm not in a good mood. I'm in a GREAT mood! |  |
| hurt | `hurt_1` | Who touched the suit?! |  |
| hurt | `hurt_2` | That's coming out of your #@!% salary! |  |
| nearmiss | `nearmiss_1` | Watch the gold chains! |  |
| nearmiss | `nearmiss_2` | Do you know who I am?! ME! |  |
| ko | `ko_1` | You're off the project! |  |
| ko | `ko_2` | Go home! Take a bonus! No bonus! |  |
| defeat | `defeat_1` | I'll sue! I'll sue EVERYBODY! |  |
| defeat | `defeat_2` | Get me a lawyer! Two lawyers! |  |
| pickup | `pickup_1` | Cash! Lovely, lovely cash! |  |
| pickup | `pickup_2` | Is it taxable? Who cares! |  |
| taunt | `taunt_1` | You're fired. Also, you're promoted. Also, fired. |  |
| taunt | `taunt_2` | My phone has more power than you! |  |
| grunt | `grunt_1` | &lt;grunt&gt; Hrraah! Overtime! | effortful |
| grunt | `grunt_2` | &lt;groan&gt; Ugh! Union break! | pained |
| laugh | `laugh_1` | &lt;laugh&gt; Ha! Put it in the trailer! | loud, barking laugh |
| battlecry | `battlecry_1` | &lt;shout&gt; This is MY set! | full volume |
| surprise | `surprise_1` | &lt;gasp&gt; Who #@!% cut my scene?! | outraged |
| cheer | `cheer_1` | &lt;cheer&gt; Jackpot! Jackpot! Dance break! | sudden joy |

### Slay Claus (`slayclaus`) - 33 lines

| Event | Id | Text | Line style |
|---|---|---|---|
| select | `select_1` | Ho ho... no. | flat and weary |
| select | `select_2` | Another year. Another list. |  |
| select | `select_3` | Don't ask about the elves. |  |
| intro | `intro_1` | Checking the list. You are on it. |  |
| intro | `intro_2` | Ho. Ho. Ho. Let us get this over with. |  |
| intro | `intro_3` | I have not slept since December. Any December. |  |
| attack | `attack_1` | Naughty! |  |
| attack | `attack_2` | Coal for you! |  |
| attack | `attack_3` | Down the chimney! |  |
| special | `special_1` | Delivery! |  |
| special | `special_2` | Sleigh time. |  |
| special | `special_3` | Special delivery. No signature. |  |
| victory | `victory_1` | You just made the list. Not the good one. |  |
| victory | `victory_2` | Merry... whatever. |  |
| victory | `victory_3` | Tell the elves I won. They will pretend to care. |  |
| hurt | `hurt_1` | Ow! My back! Forty years of chimneys! |  |
| hurt | `hurt_2` | Not the beard! |  |
| nearmiss | `nearmiss_1` | Missed! Still got the reflexes. |  |
| nearmiss | `nearmiss_2` | Watch the beard! |  |
| ko | `ko_1` | Naughty. Very naughty. |  |
| ko | `ko_2` | Sleep tight. Nobody's coming. |  |
| defeat | `defeat_1` | I didn't want to deliver tonight anyway. |  |
| defeat | `defeat_2` | Cancel Christmas. I am done. |  |
| pickup | `pickup_1` | A gift? For me? Finally. |  |
| pickup | `pickup_2` | Is it milk and cookies? Say yes. |  |
| taunt | `taunt_1` | I don't know how the magic works. I just hit things. |  |
| taunt | `taunt_2` | I know if you have been bad. You have. |  |
| grunt | `grunt_1` | &lt;grunt&gt; Hnnng! | effortful |
| grunt | `grunt_2` | &lt;groan&gt; Too old for this sleigh. | weary |
| laugh | `laugh_1` | Ho ho ho. &lt;chuckle&gt; ...No. | a jolly laugh that sours halfway |
| battlecry | `battlecry_1` | &lt;growl&gt; Ho. Ho. HO! | jolly turning to menace |
| surprise | `surprise_1` | &lt;gasp&gt; Who touched my sleigh?! | outraged |
| cheer | `cheer_1` | &lt;cheer&gt; Ho ho HOORAY! ...Tell nobody. | a rare burst of joy, then embarrassed |

### Announcer (`announcer`) - 83 lines

| Event | Id | Text | Line style |
|---|---|---|---|
| ready | `ready` | Get ready! |  |
| ready | `ready_b` | Heroes, ready? |  |
| three | `three` | Three! |  |
| two | `two` | Two! |  |
| one | `one` | One! |  |
| go | `go` | GO! |  |
| go | `go_b` | Let's GO! |  |
| go | `go_c` | Go, go, GO! |  |
| finish | `finish` | FINISH! |  |
| finish | `finish_b` | And that's the end! |  |
| ko | `ko` | K. O.! |  |
| ko | `ko_b` | Knockout! |  |
| ko | `ko_c` | Lights out! |  |
| double_ko | `double_ko` | Double K. O.! |  |
| winner | `winner` | We have a winner! |  |
| winner | `winner_b` | And the winner is... |  |
| draw | `draw` | It's a draw! |  |
| draw | `draw_b` | Nobody wins! What a show! |  |
| game_over | `game_over` | Game over! |  |
| game_over | `game_over_b` | That's the game, folks! |  |
| sudden_death | `sudden_death` | Sudden death! |  |
| hurry_up | `hurry_up` | Hurry up! |  |
| hurry_up | `hurry_up_b` | Time's running out! |  |
| new_record | `new_record` | New record! |  |
| new_record | `new_record_b` | A brand new record! |  |
| perfect | `perfect` | PERFECT! |  |
| perfect | `perfect_b` | Not a scratch! Perfect! |  |
| round_1 | `round_1` | Round one! |  |
| round_2 | `round_2` | Round two! |  |
| round_3 | `round_3` | Round three! |  |
| round_4 | `round_4` | Round four! |  |
| round_5 | `round_5` | Round five! |  |
| final_round | `final_round` | Final round! |  |
| player_1_wins | `player_1_wins` | Player one wins! |  |
| player_2_wins | `player_2_wins` | Player two wins! |  |
| player_3_wins | `player_3_wins` | Player three wins! |  |
| player_4_wins | `player_4_wins` | Player four wins! |  |
| game_maze-mayhem | `game_maze-mayhem` | Maze Mayhem! Stamp every path! |  |
| game_bridge-brawl | `game_bridge-brawl` | Bridge Brawl! Smash your way across! |  |
| game_trigger-frenzy | `game_trigger-frenzy` | Trigger Frenzy! Lock and load the paint! |  |
| game_chaos-crew | `game_chaos-crew` | Chaos Crew! Get that conga line going! |  |
| game_bomb-squad | `game_bomb-squad` | Bomb Squad! Light those fuses! |  |
| game_action-arena | `game_action-arena` | Action Arena! Fists up, heroes! |  |
| tournament_start | `tournament_start` | Welcome to the Action Arcade Party Tournament! |  |
| standings | `standings` | Let's check the standings! |  |
| next_up | `next_up` | Next up! |  |
| next_up | `next_up_b` | Coming up next! |  |
| final_standings | `final_standings` | The final standings! |  |
| champion | `champion` | Your champion! |  |
| champion | `champion_b` | All hail the champion! |  |
| name_mcpain | `name_mcpain` | John... McPAIN! |  |
| name_governator | `name_governator` | The Jungle... GOVERNATOR! |  |
| name_bride | `name_bride` | The Runaway... BRIDE! |  |
| name_deadfool | `name_deadfool` | Dead... FOOL! |  |
| name_tuxinator | `name_tuxinator` | The mighty... TUXINATOR! |  |
| name_wolfgang | `name_wolfgang` | Lone... WOLFGANG! |  |
| name_wuhoo | `name_wuhoo` | Master... WU-HOO! |  |
| name_germinator | `name_germinator` | The... GERMINATOR! |  |
| name_riley | `name_riley` | Ripsaw... RILEY! |  |
| name_bones | `name_bones` | Montana... BONES! |  |
| name_ohno | `name_ohno` | Agent... Double-Oh-NO! |  |
| name_maxine | `name_maxine` | Mad... MAXINE! |  |
| name_juan | `name_juan` | The Chosen... JUAN! |  |
| name_yeti | `name_yeti` | Baba... YETI! |  |
| name_robochop | `name_robochop` | ROBO... CHOP! |  |
| name_ian | `name_ian` | Ian the... BARBER-IAN! |  |
| name_shhnobi | `name_shhnobi` | Shhh... NOBI! | drop to a hushed whisper on "Shhh", then explode on "NOBI" |
| name_gran | `name_gran` | Gran... HELLSING! |  |
| name_creditor | `name_creditor` | The... CREDITOR! |  |
| name_major | `name_major` | Major... MALFUNCTION! |  |
| name_smirk | `name_smirk` | Smirk... LAZARUS! |  |
| name_bossman | `name_bossman` | Les... BOSSMAN! |  |
| name_slayclaus | `name_slayclaus` | Slay... CLAUS! |  |
| hype | `hype_1` | What a move! |  |
| hype | `hype_2` | Unbelievable! |  |
| hype | `hype_3` | The crowd goes wild! |  |
| hype | `hype_4` | Somebody call a stunt double! |  |
| hype | `hype_5` | That's gonna leave a mark! |  |
| hype | `hype_6` | Explosive! |  |
| hype | `hype_7` | Now THAT is action! |  |
| hype | `hype_8` | Roll the instant replay! |  |
| hype | `hype_9` | Box office gold! |  |
| hype | `hype_10` | It's a blockbuster! |  |

## 7. Audio conventions

- **Files:** `public/assets/audio/voice/<characterId>/<lineId>.ogg`, e.g.
  `public/assets/audio/voice/tuxinator/ko_1.ogg`. Announcer: `public/assets/audio/voice/announcer/<lineId>.ogg`,
  e.g. `.../announcer/go_b.ogg`. Lower-case, no spaces, exactly the id from `lines.json`.
- **Source:** mono, 24 kHz, 16-bit WAV, kept in `art_src/voice/raw/` (not shipped).
- **Processing order:** trim leading and trailing silence -> post-processing (section 4) -> loudness normalise to
  **-16 LUFS** (integrated), true peak below -1 dBTP -> 20-40 ms fade in and out -> encode **Opus in OGG**, mono.
- **Playback rules live in the engine** (`src/core/audio`), not in the clips: one line per speaker at a time, at most
  two voices at once, barks (`attack`, `grunt`, `hurt`, `nearmiss`) are rate-limited with per-event cooldowns, and
  higher-priority lines (`ko`, `victory`, announcer) can cut lower ones. A missing clip is not an error; the
  subtitle still shows.
- **Subtitles:** the subtitle is the line `text` with every `<tag>` removed and spaces tidied
  (`"Heh. <chuckle> Figures."` -> `"Heh. Figures."`).
- **Line ids:** heroes use `<event>_<n>`. The announcer uses its key as the id; variants end in `_b`, `_c`, and the
  `event` field holds the base key (`go_b` -> event `go`). `hype_1`..`hype_10` share event `hype`.

## 8. Review checklist for every generated clip

1. Right words: exactly the `text`, nothing added (no spoken stage directions, no tag names read aloud).
2. In character: matches the speaker's style and sounds like the same person as their other clips.
3. Not cut off at the start or end. Last syllable is complete.
4. Length 0.3-5 s. Much longer than expected usually means it read something extra.
5. Not robotic or flat (except Germinator and RoboChop, who are meant to be), no glitches, no clipping.
6. Non-verbal clips actually contain the sound (a real laugh, grunt, gasp), not just the word.
7. Accent is light and respectful. If in doubt, regenerate without the accent.
8. Loudness about -16 LUFS after normalising; no clip sticks out in a quick listen through the set.

## 9. AI credit

All voices in Action Arcade are AI-generated (Gemini TTS). They are not recordings of human actors and must never be
presented as such. The credits must say so, for example: "Character voices generated with AI (Google Gemini TTS)."
