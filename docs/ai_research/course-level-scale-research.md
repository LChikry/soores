# Course level scale: reference and research notes

Last updated: 2026-10-02.

## Level scale (labels confirmed by LC, 2026-10-02)

Five levels: Newcomer, Beginner, Intermediate, Competent, Expert. Each step up changes one thing: either the tasks get harder or the help goes away.

### Reference table

| Rank | Level | In one line | Knows | Can do | Help needed |
|---|---|---|---|---|---|
| 0 | Newcomer | "I haven't started." | Nothing about the topic, or only its name and purpose | Nothing yet | Not applicable |
| 1 | Beginner | "I can do small exercises when shown how." | The core vocabulary and basic concepts | Can complete small, simple exercises by following an example, and make small changes to a working example | Guidance for every new kind of task |
| 2 | Intermediate | "I can do real tasks, with help when I get stuck." | The main concepts and how they fit together; the common tools and patterns | Can work on real, typical tasks that combine several concepts | Help when stuck: a worked example, a walkthrough or a mentor |
| 3 | Competent | "I can do real tasks on my own." | The standard practices, when to use which, and where to look things up | Can complete typical real tasks from start to finish, choose a suitable approach, and find and fix own mistakes | Reference material only |
| 4 | Expert | "I can solve hard, unfamiliar problems and justify my decisions." | Why things work underneath, the trade-offs between approaches, and the limits of standard practice | Can solve hard, open-ended problems, make design and architecture decisions, and adapt when the standard approach does not fit | None |

### Telling neighbouring levels apart

- Newcomer or Beginner: can they complete a small exercise when shown how?
- Beginner or Intermediate: can they work on a real task, not just an exercise?
- Intermediate or Competent: can they finish it without anyone's help?
- Competent or Expert: can they solve a problem with no known recipe and justify their choices?

### How to place a course

1. Rate against the course's own topic only. Knowledge needed from other topics goes in prerequisites.
2. Entry level is what a learner must already have to keep up. Look at what the course uses without explaining.
3. Exit level is what a learner can do after completing it. Judge by what the course works through in full, not by topics it only mentions.
4. Exit is never Newcomer, and exit is never below entry.
5. When torn between two levels, pick the higher entry and the lower exit.
6. Expert means the course teaches expert-level knowledge (design decisions, trade-offs, internals). It does not promise that finishing it makes someone an expert.

### Worked examples (topic: Python)

| Course | Entry | Exit |
|---|---|---|
| Python basics: variables, loops and functions, with exercises | Newcomer | Beginner |
| Build three small apps, step by step | Beginner | Intermediate |
| Complete Python course, from the first line to building projects on your own | Newcomer | Competent |
| Python internals, performance and designing large applications | Competent | Expert |

### Labels considered and rejected

- Master: a course cannot honestly promise it.
- Naive: reads as "gullible" in everyday English and French; replaced by Newcomer.
- Novice: too close to Newcomer in look and meaning; replaced by Beginner.
- Apprentice, Junior, Associate, Professional, Practitioner: LC did not like Apprentice; the others are job or certificate titles.
- Proficient: LC replaced it with Expert, meaning expert-level knowledge such as intuition for trade-offs and software architecture.
- A four-level version (Newcomer, Novice, Competent, Proficient) was tried and dropped: the first two felt too close and the gap to Competent too large.

## Data model (proposal, not yet confirmed)

- A course has a level **range**, not a single level: `entryLevel` (what it expects) and `exitLevel` (where it leaves you), both relative to the course's own topic.
- Requirements from other topics are `prerequisites[]` of `{ topic, minLevel }` on the same scale.
- Each level has an explicit numeric rank (0 to 4) so ranges can be compared and queried.
- Open questions for LC: allow `entry == exit`? enum or reference table (i18n, Arabic)?

## Literature check on the Dreyfus model (2026-10-01)

Question: is there a consensus revision of the Dreyfus skill acquisition model, or is the original sound?

Findings:

- No consensus revision exists. Bloom's taxonomy had a formal 2001 revision that became the standard; Dreyfus has nothing equivalent.
- The authors changed it themselves. 1980 report: novice, competence, proficiency, expertise, mastery. 1986 book: novice, advanced beginner, competent, proficient, expert. Later they added stages above expert, and the 2021 version (Rousse and Dreyfus) has six stages ending in mastery. That paper is philosophical and presents no new data.
- Peer-reviewed critiques agree the stages lack empirical support: Gobet and Chassy (2008, 2009), Peña (2010), Dall'Alba and Sandberg (2006, Review of Educational Research), Kinchin and Cabot (2010).
- Field adaptations are many and local: Benner (nursing), Carraccio 2008 and ACGME Milestones (medicine), Park 2015 (adds "absolute beginner" below novice), Khan and Ramachandran 2012, OASIS 2025. None is a general standard.
- Ericsson (2008): years of experience only weakly predict performance, so level cannot be inferred from time spent.
- Hubert Dreyfus (On the Internet, 2001) argued distance learning produces only competence. This is why "Expert" as a course exit is defined as knowledge taught, not as a promise about the learner.
- What a validated scale looks like: CEFR descriptors were statistically calibrated (Rasch model) on teacher judgments, and again for the 2018 Companion Volume.
- Workforce scales (NIH, OPM, SFIA) define levels by autonomy, supervision and complexity, which matches the "help needed" column above.
- Alexander's Model of Domain Learning (acclimation, competence, proficiency) comes from studies of students in academic subjects and is a closer theoretical fit for courses than Dreyfus.

Implication: treat the scale as a practical convention, do not present it as "the Dreyfus model", and let community feedback on level accuracy calibrate it over time.

## Key sources

- Dreyfus and Dreyfus 1980 report: https://www.academia.edu/30981679/A_Five_Stage_Model_of_the_Mental_Activities_Involved_in_Directed_Skill_Acquisition
- Rousse and Dreyfus 2021: https://philarchive.org/archive/ROURTS
- Gobet and Chassy 2008: https://bura.brunel.ac.uk/bitstream/2438/612/1/Gobet-Chassy-Expert-Intuition-in-Nursing-BURA.pdf
- Peña 2010: https://www.tandfonline.com/doi/full/10.3402/meo.v15i0.4846
- Dall'Alba and Sandberg 2006: https://eric.ed.gov/?id=EJ751157
- Kinchin and Cabot 2010: https://eric.ed.gov/?id=EJ892729
- Park 2015: https://www.jeehp.org/journal/view.php?doi=10.3352%2Fjeehp.2015.12.54
- Ericsson 2008: https://pubmed.ncbi.nlm.nih.gov/18778378/
- Alexander 2003: https://eric.ed.gov/?id=EJ782494
- North and Piccardo 2019 (CEFR validation): https://www.dgff.de/assets/Uploads/ZFF-2-2019-01-North-Piccardo.pdf
- NIST review of proficiency scales: https://www.nist.gov/document/nist-nice-framework-measuring-cybersecurity-workforce-capabilities
