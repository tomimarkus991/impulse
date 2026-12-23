# Tendon load pacing

Researched 2026-12-23 for the tendon load plan (`mobile/src/workout/loadPlan.ts`). Tendon-heavy exercises add the exercise's step (usually 1 kg) every 4 weeks, and only after 6 clean sessions (`CLEAN_SESSIONS = 6`, `MAX_RPE = 7`). Other exercises add about 2.5% of (bodyweight + added kg), rounded to 1.25 kg, every 2 weeks (`BODY_STEP_SHARE = 0.025`). The slow pace came from the user's own tendon injury on straight-arm raises, not from a source. This note checks how much of that a source can back.

## How to read this

- Each claim cites a source from the [Sources](#sources) list as **[S1]**, **[S2]** and so on.
- **Read** level per source: *abstract* means only the abstract or an abstract-level search summary was read. No full text was read for this note, so protocol details beyond the abstract are not claimed.
- **Opinion** marks expert or coaching advice with no study behind it. **Extrapolation** marks a study result applied outside the population or task it tested. **Unverified** marks a claim no source backs, including this note's arithmetic and its mapping onto the app.
- "Strength" means the load a person can lift. It rises partly through nervous-system changes, which are fast. "Tendon adaptation" means measured changes in tendon stiffness, material (Young's modulus) or cross-sectional area (CSA).

## Bottom line

1. **Yes, the tendon lags strength.** In a 12-week isometric study, strength rose about 40%, but tendon stiffness did not change for the first 2 months. It became significant only at the end [S1]. Tendon stiffness was also lost about twice as fast as strength once training stopped [S1]. Note that muscle CSA lagged too. The gap is between *strength* (which sets the load you can lift) and *tissue* (muscle and tendon), not only between muscle and tendon.
2. **The adult tendon core barely renews.** Carbon-14 dating shows the Achilles tendon core is essentially laid down by the end of growth and not replaced afterwards. Muscle turns over continuously [S2]. Tendon adaptation in adults therefore works through slower changes in material and the outer tissue, not through rebuilding the whole tendon.
3. **Tendons need high load to adapt.** Stiffness gains depend on loading intensity, not on contraction type [S3]. One Achilles study found adaptation only with high strain (about 90% MVC), not at about 55% [S4]. Longer contractions beat short ones at 70% MVC [S5].
4. **Collagen synthesis peaks about 24 h after loading and stays raised at 72 h** [S6][S7]. Breakdown seems to peak earlier than synthesis [S8]. A rest gap of 48–72 h between hard sessions on the same tendon fits this timing, but no study tests the gap directly (**extrapolation**).
5. **No source gives a pace in kg or % per week for straight-arm, wrist or finger work.** The one controlled added-weight finger study added 1.25 kg every week for 8 weeks without reported harm [S9], but it was not designed to measure injuries. Everything below about weeks per step is a **judgement call**.
6. **The exercises that injure tendons and pulleys in sport are the ones the app flags.** Finger pulley ruptures are the most common overuse injury in climbers [S10]. Wrist pain is very common in gymnasts [S11][S12]. For straight-arm elbow and biceps load on rings, no injury study was found. The case rests on biomechanics, coaching opinion and the user's own injury.

## 1. Do tendons adapt more slowly than muscle?

### Turnover

- **Heinemeier et al. 2013** [S2]: 14C bomb-pulse dating of 28 Achilles tendon cores and 4 muscle samples. Tendon 14C matched the atmosphere of the donor's youth, which shows "a very limited tissue turnover". Muscle matched the atmosphere about 2 years before sampling, which shows continuous turnover. The authors say this "likely explains the poor regenerative capacity of tendon tissue."
- **Magnusson & Kjaer 2019** [S13] (review, J Physiol): covers how tendon responds to loading, unloading, ageing and injury. Several of its summary-table rows rest on animal data only. Abstract only.

### Synthesis after one session

- **Miller et al. 2005** [S6]: 1 h of one-legged kicking at 67% Wmax. Collagen synthesis in tendon and muscle and myofibrillar protein synthesis all rose by 6 h and peaked at 24 h. Tendon collagen synthesis was still raised at 72 h. At its peak, tendon collagen synthesis (≈ 0.077%/h) was lower than myofibrillar synthesis (≈ 0.121%/h).
- **Langberg et al. 1999** [S7]: 3 h run in 7 trained runners, measured by microdialysis next to the Achilles tendon. The synthesis marker PICP was about 3× resting levels 72 h after the run. The degradation marker ICTP dipped briefly in the early recovery period.
- **Magnusson, Langberg & Kjaer 2010** [S8] (review, Nat Rev Rheumatol): synthesis peaks about 24 h after exercise and stays raised for about 3 days. Degradation also rises but "seems to peak earlier than the synthesis". The often-quoted net loss of collagen for the first 24–36 h, followed by net gain, could not be confirmed from the abstract. It is **unverified** here.

### Time course of stiffness and size

| Study | Training | Tendon result | Strength / muscle result |
|---|---|---|---|
| Kubo et al. 2010 [S1], 8 subjects | 3 months isometric knee extension, measured monthly, then 3 months detraining | Stiffness unchanged until month 2, significant at month 3. Back to baseline after 2 months of detraining. | Strength +40.5% at 3 months, still kept after detraining. Muscle CSA also lagged until month 2. |
| Seynnes et al. 2009 [S14], 15 men | 9 weeks knee extension | Stiffness +24%, modulus +20%, CSA +5–6% (regional) | Force +31%, muscle PCSA +7%. Tendon changes did not track strength gains. |
| Kubo et al. 2001 [S15] | 12 weeks isometric at 70% MVC | Stiffness and Young's modulus up | Strength and size up |
| Bohm et al. 2015 [S3], meta-analysis, 27 studies, 37 interventions, ≥ 8 weeks | Various | Effect size 0.70 for stiffness, 0.69 for modulus, 0.24 for CSA. Interventions > 12 weeks had larger effects (not significant). | — |
| Wiesinger et al. 2015 [S16], systematic review, 35 studies | Various | Tendon adapts to training almost every time, but changes vary a lot. Years of training go with larger CSA. | — |
| Couppé et al. 2008 [S17], 7 fencers and badminton players | Years of one-sided sport loading | Lead-leg patellar tendon larger and stiffer | Lead leg stronger |

**Reading:** stiffness changes show up after about 2–3 months of hard loading [S1][S14][S3]. CSA changes are small over weeks and mainly seen after years [S3][S16][S17]. Strength rises from the first weeks [S1]. So the load a person *can* lift runs ahead of what the tendon has adapted to for the first 2–3 months of a new stimulus.

### Muscle–tendon imbalance

- **Mersmann et al. 2014** [S18], adolescent athletes: "evidence of an imbalanced development of muscle strength and tendon mechanical and morphological properties", which "may have implications for the risk of tendon overuse injuries." The citation was confirmed from a library record; the DOI could not be verified.
- **Mersmann, Bohm & Arampatzis 2017** [S19] (review): an imbalanced adaptation of muscle and tendon "might contribute to the etiology of tendinopathies". They also note that plyometric loading drives muscle more than tendon.
- Both concern adolescents, whose growth adds its own stimulus. Applying the imbalance idea to a 78 kg adult doing weighted calisthenics is **extrapolation**. Kubo 2010 [S1] shows the same lag in adults, but without injury outcomes.

## 2. What drives tendon adaptation, and how much rest?

- **High load.** In Bohm 2015, stiffness gains depended on loading intensity but not on contraction type (isometric, concentric, eccentric) [S3]. The review recommends "a high loading intensity" over "a longer intervention duration (> 12 weeks)" (abstract).
- **High strain threshold.** Arampatzis et al. 2007 [S4]: two programmes with the same frequency and volume. Only the high-strain one (about 90% MVC, 4.5–5% tendon strain) changed the Achilles tendon; the low-strain one (about 55% MVC) did not. The 55% and 90% figures come from a later review describing the study, not from the abstract.
- **Long contractions.** Kubo et al. 2001 [S5]: at 70% MVC, training with long contractions raised tendon stiffness; training with short contractions did not.
- **Short bouts, long rest (engineered tissue).** Baar 2017 [S21]: engineered human ligaments stop responding to a stimulus within about 10 minutes. Short bouts (< 10 min) with about 6 h of rest work best. This is *in vitro* work, so it is a hypothesis for training, not a tested protocol.
- **Recovery need of 36–72 h.** Synthesis peaks at about 24 h and is still raised at 72 h [S6][S7]. Breakdown rises earlier [S8]. That fits a gap of 48–72 h before loading the same tendon hard again, but no study compared rest gaps for tendon outcomes. **Extrapolation.**

**Consequence for the app:** the tendon needs *heavy* loading to adapt, so a plan that keeps the load easy does not protect it. What the evidence supports is slow *increases* in a load that is already heavy, plus spacing between sessions. A workout RPE ≤ 7 does not conflict with this: a hold at a high fraction of max can still leave reps in reserve. It does mean the clean-session rule should not push the user toward light loads (**unverified** reasoning).

## 3. Which exercises load tendons out of proportion to muscle?

### Evidence found

- **Finger flexor pulleys (climbing).** Pulley injuries are the most common overuse injury in rock climbers, and the crimp grip is the mechanism [S10]. A biomechanical model estimated pulley forces at up to 2–4× the fingertip force in the crimp grip, far lower in an open ("slope") grip [S22]. Finger curls and finger leans load the same flexor tendons and pulleys, mostly in an open-hand position (**extrapolation**: no study of finger curls).
- **Wrist (gymnastics).** Wrist pain is reported in up to 88% of gymnasts [S12]. DiFiori et al. tie it to repeated weight-bearing on the wrist and to growth-plate injury in young gymnasts [S11]. Benjamin et al. advise "limiting excessive wrist loading" [S23]. Most of these data are in children and adolescents with open growth plates, so applying them to an adult on planche leans or finger leans is **extrapolation**.
- **Still rings.** Rings elements and their training drills "require a high training load" (systematic review, 37 studies) [S24]. Bernasconi's iron cross studies are EMG studies of shoulder muscles; they were cited in [S24] but not read for this note. No study was found that measures elbow or biceps-tendon load in the iron cross, front lever or planche.
- **Distal biceps.** Ruptures typically come from a forceful eccentric load on a flexed, supinated elbow (case-report literature, not read in full). No case report or series was found linking it to rings or straight-arm calisthenics. **Unsourced** for this population.

### Straight-arm work (opinion and reasoning)

- With the elbow straight, the elbow flexors (mainly biceps) hold the joint against the load and resist hyperextension, while the shoulder muscles move the body. The biceps tendons take a large share of the load at long muscle length, and a straight-arm hold cannot be rescued by bending the arm. This is the usual coaching explanation for elbow and biceps tendon pain from front levers, planches and crosses (**opinion**; no biomechanics paper found that quantifies it).
- Steven Low (*Overcoming Gravity*, *Overcoming Tendonitis*) is the best-known coach to argue that connective tissue limits straight-arm progress; the book text itself was not read. **Opinion.**
- The user's own injury on straight-arm raises is one case. It fits the pattern, but it is not evidence of a rate.

### Bent-arm pull-ups and dips

- No source was found that treats weighted pull-ups or dips as limited by tendon adaptation more than by muscle strength. They are ordinary resistance training, which is what the tendon studies above used: tendon adapts to it, a bit slower than strength [S1][S3].
- Distal biceps ruptures happen in lifters (case reports), and dips put the shoulder under load at end range. Those are risks of technique and range of motion, not of how fast added load rises. **Unverified** that slower pacing would help.

## 4. Is there a figure for how fast the load can rise?

- **No evidence-based or consensus pace exists** in the sources found for straight-arm, wrist or finger loads: not in kg per week, % per week or weeks per step.
- **The closest data point:** Mundry et al. 2021 [S9], a randomised trial with 30 climbers (27 completed). The added-weight hangboard group added **1.25 kg every week** for 8 weeks at a fixed hang time and gained more grip strength than controls. Injury reporting was not checked (the full text was not read), and 8 weeks is shorter than the 2–3 months tendon stiffness takes to change [S1]. So this shows the pace is *tolerable for 8 weeks in trained climbers*, not that it is safe over a year. 1.25 kg is about 1.5–2% of bodyweight per week for a 65–80 kg climber (**unverified** arithmetic).
- Hermans et al. 2022 [S25], 10-week hangboard RCT in 35 climbers: two sessions a week improved maximal finger strength. The progression rule was not in the abstract.
- **Coaching (opinion):** coaches such as Steven Low say connective tissue sets the pace for straight-arm skills and that progress there takes months to years. No figure from the book was verified, so none is quoted.
- **Tendon physiology gives a time scale, not a rate.** A new load level takes about 2–3 months to show up as a stiffer tendon [S1][S14][S3]. A 4-week step therefore means a new step starts before the last one has shown up in tendon stiffness. Spacing steps at 8–12 weeks would match the physiology more literally, but nothing shows that pace prevents injury (**extrapolation**).

## Exercise classification

"Tendon-paced" means: raise added load on the slower tendon schedule, not the normal schedule.

| Exercise | Tendon-paced | Why |
|---|---|---|
| Tuck front lever | Yes | Straight-arm hold; elbow flexors and biceps tendon resist the load at long length. **Opinion**; no direct study. Rings drills carry high loads [S24]. |
| Advanced tuck front lever | Yes | As tuck front lever, with a longer lever. **Opinion.** |
| Front lever raise | Yes | Straight-arm, dynamic, under the same load as the hold. **Opinion.** |
| Planche lean | Yes | Straight arm plus loaded wrist extension. Wrist: extrapolation from gymnastics [S11][S12][S23]; elbow: **opinion**. |
| Pseudo planche push-up | Yes | Bent-arm, but the wrist carries heavy extension load and the biceps is loaded by the forward lean. Wrist: extrapolation [S11][S12]; rest **opinion**. |
| Straight-arm raise | Yes | Straight-arm shoulder flexion/extension; the user's own injury. **Opinion** plus one case. |
| Straight-arm pulldown | Yes | Same joint position as the straight-arm raise. Loads are usually lighter, so a percentage step suits it better than a fixed 1 kg. **Opinion.** |
| Iron Cross | Yes, the strongest case | Extreme straight-arm load at the shoulder and elbow; rings loads are high [S24]. Passive shoulder structures are stretched in the position (**unverified**; mentioned in a search summary, source not read). |
| Finger lean | Yes | Loads finger and wrist extension with bodyweight. Extrapolation from wrist data [S11][S12]; **opinion**. |
| False-grip hang | Yes | Loaded wrist flexion over the ring; forearm tendons, not big muscles, hold it. **Opinion**; no study found. |
| Finger curls | Yes | Finger flexor tendons and pulleys, the most common overuse injury site in climbers [S10][S22]. Extrapolation from climbing. |
| Muscle up | No (borderline) | Bent-arm and dynamic; the transition loads the shoulder and, with a false grip, the wrist. Added load is rarely large. **Opinion**: pace it like a normal lift, and keep the false grip under the tendon rule if it is trained separately. |
| L-sit | No | Limited by hip-flexor and trunk strength; the arms support bodyweight in a straight line. Added load is rare. **Opinion.** |
| Wrist curls | Yes | Small muscles on long tendons; a fixed 1 kg is a large % of a small load. Wrist overuse: extrapolation [S23]. Mostly **opinion**. |
| Pull-up | No | Bent-arm, muscle-driven; the ordinary resistance training the tendon studies used [S1][S3]. No source treats it as tendon-limited. |
| Ring dip | No | As pull-up. The shoulder end range is a technique and range-of-motion risk, not a load-pacing one. **Unverified** that slower pacing helps. |

## Recommended pace for the app

| Setting | Recommendation | Basis |
|---|---|---|
| Weeks per step (tendon-heavy) | **Keep 4.** Offer up to 8 for the iron cross and after a pain flag. | **Judgement call.** Tendon stiffness takes about 8–12 weeks to change [S1][S14][S3], so 4 weeks is already faster than the tissue shows change; 8 weeks matches it. The only measured pace (1.25 kg/week [S9]) was faster than 4 weeks and lasted only 8 weeks. Nothing tests either value against injury. |
| Step size (tendon-heavy) | **Keep 1 kg for straight-arm and iron cross work.** For small loads (wrist curls, finger curls, straight-arm pulldown), use about 2.5% of the working load, with a 0.5 kg minimum (`MIN_STEP_KG`). | **Judgement call.** 1 kg on a 78 kg + 5 kg front lever is about 1.2% of total load per 4 weeks, which is small. 1 kg on a 15 kg wrist curl is about 7%, which is large (**unverified** arithmetic). No source gives a step size. |
| Clean sessions per step | **Keep 6.** | **Judgement call.** At 2–3 sessions a week, 6 sessions take 2–3 weeks, so the 4-week clock usually decides. The count makes a difference only when sessions are missed or not clean, which is its purpose. No source. |
| RPE cap for a clean session | **Keep ≤ 7**, and say in the copy that the load itself should be heavy. | Adaptation needs high load [S3][S4], so "clean" should mean controlled, not light. The cap of 7 is a **judgement call**. |
| Rest between sessions of the same tendon-heavy exercise | **Suggest at least 48 h** (not enforced today). | Synthesis peaks at about 24 h and is still raised at 72 h [S6][S7]; breakdown peaks earlier [S8]. **Extrapolation**: no study tests rest gaps for tendon outcomes. |
| Bent-arm pull-ups and dips | **Keep them on the normal plan** (2 weeks, 2.5% of total load). | No evidence they are tendon-limited (section 3). The 2-week / 2.5% rule itself was not researched here. |

## What's uncertain

- No study measures tendon or ligament load in straight-arm calisthenics (front lever, planche, cross). The elbow and biceps case is coaching opinion plus one personal injury.
- No study gives an injury-safe rate of load increase for any of the flagged exercises. The 4-week and 1 kg figures are judgement calls.
- The tendon time-course studies use the Achilles and patellar tendons under leg exercises. Whether the biceps, wrist and finger tendons follow the same time scale is **unverified**.
- The wrist data come mostly from young gymnasts with open growth plates, so they may overstate the risk for adults.
- The 24–36 h net collagen loss after exercise is often quoted but could not be confirmed from the abstracts read.
- Only abstracts were read. Protocol details (hold times, exact % MVC, injury reporting in [S9]) were not checked in full text.
- Tendon response varies a lot between people [S16], so one pace for everyone will be too slow for some and too fast for others.

## Sources

| # | Source | Read |
|---|---|---|
| S1 | Kubo K, Ikebukuro T, Yata H, Tsunoda N, Kanehisa H. Time course of changes in muscle and tendon properties during strength training and detraining. *J Strength Cond Res* 2010;24(2):322–331. doi:10.1519/JSC.0b013e3181c865e2. https://pubmed.ncbi.nlm.nih.gov/19996769/ | abstract |
| S2 | Heinemeier KM, Schjerling P, Heinemeier J, Magnusson SP, Kjaer M. Lack of tissue renewal in human adult Achilles tendon is revealed by nuclear bomb 14C. *FASEB J* 2013;27(5):2074–2079. doi:10.1096/fj.12-225599. https://pmc.ncbi.nlm.nih.gov/articles/PMC3633810 | abstract + figure captions |
| S3 | Bohm S, Mersmann F, Arampatzis A. Human tendon adaptation in response to mechanical loading: a systematic review and meta-analysis of exercise intervention studies on healthy adults. *Sports Med Open* 2015;1:7. doi:10.1186/s40798-015-0009-9. https://pmc.ncbi.nlm.nih.gov/articles/PMC4532714 | abstract |
| S4 | Arampatzis A, Karamanidis K, Albracht K. Adaptational responses of the human Achilles tendon by modulation of the applied cyclic strain magnitude. *J Exp Biol* 2007;210(15):2743–2753. doi:10.1242/jeb.003814 | abstract; 55%/90% MVC from a later review describing it |
| S5 | Kubo K, Kanehisa H, Fukunaga T. Effects of different duration isometric contractions on tendon elasticity in human quadriceps muscles. *J Physiol* 2001;536(Pt 2):649–655. doi:10.1111/j.1469-7793.2001.0649c.xd. https://pmc.ncbi.nlm.nih.gov/articles/PMC2278867 | abstract |
| S6 | Miller BF, Olesen JL, Hansen M, et al. Coordinated collagen and muscle protein synthesis in human patella tendon and quadriceps muscle after exercise. *J Physiol* 2005;567(Pt 3):1021–1033. doi:10.1113/jphysiol.2005.093690. https://pmc.ncbi.nlm.nih.gov/articles/PMC1474228 | abstract |
| S7 | Langberg H, Skovgaard D, Petersen LJ, Bülow J, Kjaer M. Type I collagen synthesis and degradation in peritendinous tissue after exercise determined by microdialysis in humans. *J Physiol* 1999;521(1):299–306. https://pmc.ncbi.nlm.nih.gov/articles/PMC2269635 (DOI not verified) | abstract |
| S8 | Magnusson SP, Langberg H, Kjaer M. The pathogenesis of tendinopathy: balancing the response to loading. *Nat Rev Rheumatol* 2010;6(5):262–268. doi:10.1038/nrrheum.2010.43 | abstract-level excerpt |
| S9 | Mundry S, Steinmetz G, Atkinson EJ, Schilling AF, Schöffl VR, Saul D. Hangboard training in advanced climbers: a randomized controlled trial. *Sci Rep* 2021;11:13530. doi:10.1038/s41598-021-92898-2. https://pmc.ncbi.nlm.nih.gov/articles/PMC8241953/ | abstract; 1.25 kg/week from a search summary of the methods |
| S10 | Miro PH, vanSonnenberg E, Sabb DM, Schöffl V. Finger flexor pulley injuries in rock climbers. *Wilderness Environ Med* 2021;32(2):247–258. doi:10.1016/j.wem.2021.01.011 | abstract |
| S11 | DiFiori JP, Caine DJ, Malina RM. Wrist pain, distal radial physeal injury, and ulnar variance in the young gymnast. *Am J Sports Med* 2006;34(5):840–849. doi:10.1177/0363546505284848 | abstract |
| S12 | Gymnast's wrist (distal radial physeal stress syndrome). *Orthop Clin North Am* 2020 (narrative review). https://pubmed.ncbi.nlm.nih.gov/32950218/ | abstract; "up to 88%" figure from it |
| S13 | Magnusson SP, Kjaer M. The impact of loading, unloading, ageing and injury on the human tendon. *J Physiol* 2019;597(5):1283–1298. doi:10.1113/JP275450. https://pmc.ncbi.nlm.nih.gov/articles/PMC6395417 | abstract + summary table |
| S14 | Seynnes OR, Erskine RM, Maganaris CN, et al. Training-induced changes in structural and mechanical properties of the patellar tendon are related to muscle hypertrophy but not to strength gains. *J Appl Physiol* 2009;107(2):523–530. doi:10.1152/japplphysiol.00213.2009. https://pubmed.ncbi.nlm.nih.gov/19478195/ | abstract |
| S15 | Kubo K, Kanehisa H, Ito M, Fukunaga T. Effects of isometric training on the elasticity of human tendon structures in vivo. *J Appl Physiol* 2001;91(1):26–32. doi:10.1152/jappl.2001.91.1.26. https://pubmed.ncbi.nlm.nih.gov/11408409/ | abstract |
| S16 | Wiesinger HP, Kösters A, Müller E, Seynnes OR. Effects of increased loading on in vivo tendon properties: a systematic review. *Med Sci Sports Exerc* 2015;47(9):1885–1895. https://pubmed.ncbi.nlm.nih.gov/25563908/ (DOI not verified) | abstract |
| S17 | Couppé C, Kongsgaard M, Aagaard P, et al. Habitual loading results in tendon hypertrophy and increased stiffness of the human patellar tendon. *J Appl Physiol* 2008;105(3):805–810 (DOI not verified) | abstract-level summary |
| S18 | Mersmann F, Bohm S, Schroll A, Boeth H, Duda G, Arampatzis A. Evidence of imbalanced adaptation between muscle and tendon in adolescent athletes. *Scand J Med Sci Sports* 2014;24(4):e283–289 (DOI not verified; library record https://eld.bl.uk/catalog/100024880983_0x000001) | abstract-level summary |
| S19 | Mersmann F, Bohm S, Arampatzis A. Imbalances in the development of muscle and tendon as risk factor for tendinopathies in youth athletes: a review of current evidence and concepts of prevention. *Front Physiol* 2017;8:987. doi:10.3389/fphys.2017.00987 | abstract |
| S21 | Baar K. Minimizing injury and maximizing return to play: lessons from engineered ligaments. *Sports Med* 2017;47(Suppl 1):5–11. doi:10.1007/s40279-017-0719-x. https://pmc.ncbi.nlm.nih.gov/articles/PMC5371618 | abstract |
| S22 | Vigouroux L, Quaine F, Labarre-Vila A, Moutet F. Estimation of finger muscle tendon tensions and pulley forces during specific sport-climbing grip techniques. *J Biomech* 2006;39(14):2583–2592. https://hal.archives-ouvertes.fr/hal-00372241 (DOI not verified) | abstract; "2–4× fingertip force" as quoted by a later review |
| S23 | Benjamin HJ, Engel SC, Chudzik D. Wrist pain in gymnasts: a review of common overuse wrist pathology in the gymnastics athlete. *Curr Sports Med Rep* 2017;16(5):322–329. doi:10.1249/JSR.0000000000000398. https://pubmed.ncbi.nlm.nih.gov/28902754/ | abstract |
| S24 | Malíř R, Chrudimský J, Šteffl M, Stastny P. A systematic review of dynamic, kinematic, and muscle activity during gymnastic still rings elements. *Sports* 2023;11(3):50. doi:10.3390/sports11030050. https://pmc.ncbi.nlm.nih.gov/articles/PMC10059656/ | abstract |
| S25 | Hermans E, Saeterbakken AH, Vereide V, Nord ISO, Stien N, Andersen V. The effects of 10 weeks hangboard training on climbing specific maximal strength, explosive strength, and finger endurance. *Front Sports Act Living* 2022;4:888158. doi:10.3389/fspor.2022.888158 | abstract |
