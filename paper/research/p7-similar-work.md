# P7: Similar work, claim check, and source check

Search done on Dec 25, 2026, using web search and by opening the pages. For most papers we read the abstract page, not the whole paper. The table says when we read more, or when a page would not open.

---

## 1. Verdict on our claim

**KEEP the claim.** We found no system that does all three things.

> "We did not find another system that combines these three things: trapping a live attacker, proving patient care keeps running, and learning only from lessons that pass a test."

But be careful. **Each of the three parts already exists on its own somewhere:**

| Our part | Who already does something close |
|---|---|
| 1. Trap a live attacker across a network | CAGE Challenge 4 defender agents [10], Hammar's LLM incident-response planners [12, 13], the MITRE microsegmentation patent [14] |
| 2. Prove listed must-work services keep running | The agentic network repair paper checks "no regressions" with a network verifier [5]. The MITRE patent starts with "no mission link may be blocked" as a hard rule [14]. CAGE 4 only scores it as points, not proof [10] |
| 3. Keep a lesson only if a test score goes up | **PRECEPT** does this for coding agents: "A revision is kept only if fresh executions show it makes code more secure while keeping functional success" [15]. Self-Evolving Defense [16] and EVOLVE [17] also learn lasting security rules from failures |

So what is new is the **combination**, plus the **hospital setting**. Never say any single part is new.

**Optional sharper wording** (same meaning, harder to attack):

> "We did not find another system that combines all three: trapping an attacker who is already inside a network, checking with math that a listed set of patient-care connections still works, and keeping a lesson only if it raises the score on a separate test set."

**One fix for the spec (section 2 and 11):** the PACE link (`web.njit.edu/~zy8/assets/pdf/SamDaliri2025.pdf`) now gives "404 Not Found". We could not open the PDF. We only saw search summaries. Before citing PACE, find another copy (for example, IEEE BigData 2025 proceedings), or cite only what the summary says.

---

## 2. Comparison table

Key: **Yes** = it does this. **Part** = it does something close but not the same. **No** = we did not see it.

1 = traps a live attacker across a network. 2 = proves listed must-work services keep running. 3 = learns only from lessons that pass a held-out test.

| # | Name | Link | Year | What it does | 1 | 2 | 3 | How AutoPatch is different |
|---|---|---|---|---|---|---|---|---|
| 1 | **CAGE Challenge 4 / CybORG** (and LLM defenders on it, e.g. Castro et al.) | https://github.com/cage-challenge/cage-challenge-4 , https://arxiv.org/abs/2505.04843 | 2024 (contest), 2025 (LLM paper) | Simulated contest. Defender AI agents remove attackers and block traffic between zones, and lose points when normal users cannot work | **Yes** (simulated) | **Part.** Care is only points: "penalties when green agents are unable to perform their work." No proof | **Part.** Agents learn by training (RL). No lesson gate | We check every fix with math before using it, and never accept a fix that breaks a listed service. We learn written lessons, not model weights |
| 2 | **MITRE patent: "Optimizing network microsegmentation policy for cyber resilience"** (US12034758B2) | https://patents.google.com/patent/US12034758 | Filed 2021, granted 2024 | Math optimizer picks segmentation rules that balance attacker reach against "mission availability needs." Mentions "a presumed or detected adversarial presence" | **Part.** Mostly planned ahead of time | **Part.** Starts with "no mission link blocked" as a hard rule, then relaxes it to a trade-off | No. No LLM. Uses a genetic algorithm, no learning from failed fixes | We never trade away a must-work service. If no safe fix exists, we stop and ask a person. We use AI and learn lessons |
| 3 | **Hallucination-Resistant Security Planning** (Hammar, Alpcan, Lupu) | https://arxiv.org/abs/2602.05279 | 2026 | LLM suggests incident-response actions from system logs. Checks them against "system constraints and lookahead predictions." Holds back when unsure. Proves a limit on hallucination risk | **Part.** Responds to incidents from logs | **Part.** Checks constraints, but not a listed set of services | **Part.** Learns inside one incident (in-context). No lesson gate across incidents | Our math check is about the network itself: is the attacker cut off, and does each care link still work. Our lessons carry across hospitals and must pass a gate |
| 4 | **PRECEPT** (Guo et al.) | https://arxiv.org/abs/2611.33519 | 2026 | Coding agents keep a library of security rules. They rewrite the rules after their own failures | No. About code, not networks | No | **Yes.** "A revision is kept only if fresh executions show it makes code more secure while keeping functional success" | Same gate idea, very different job. We trap a network attacker and protect patient care. **Cite this. It is the closest match for part 3** |
| 5 | **Evaluating Agentic Configuration Repair for Computer Networks** (Asadli et al., ETH Zurich) | https://arxiv.org/abs/2606.06212 (read full HTML) | 2026 | LLM agents fix broken router settings, using a network verifier. Success means "zero regressions" | No. "Human errors" cause outages. No attacker | **Part.** Verifier "returns which specs are fixed, which remain broken, and any regressions" | No. Memory is only inside one task | We stop an attacker, not fix a typo. We learn across hospitals with a gate |
| 6 | **CloudFix** (Hall, Ungaro, Eiers) | https://arxiv.org/abs/2512.09957 | 2025 | LLM repairs AWS cloud permission rules. An SMT solver checks each repair against requests that must be allowed or denied | No | **Part.** Checks required allows, for cloud permissions | No | Whole-network attack in progress. Hospital must-work list. Gated lessons |
| 7 | **AutoCedar** (Vatsa et al.) | https://arxiv.org/abs/2607.03656 | 2026 | LLM writes Cedar permission rules. A solver checks them against a target that people reviewed. Failures become repair hints | No | **Part.** Checks against a reviewed target (permissions, not network services) | No. Repair hints are only inside one task | Same "AI proposes, math checks" loop. We use it for live network containment |
| 8 | **RAISE** (Zhou, Vatsa, Eiers) | https://arxiv.org/abs/2609.33796 | 2026 | Trains an LLM (changes its weights) with feedback from a verifier, to write Cedar permission rules | No | **Part.** Same as AutoCedar | **Part.** Learns by training, tested on held-out cases. Not a lesson gate | We never change the model. We change written lessons and instructions, with a gate |
| 9 | **RESTRICTER** (Stony Brook, Galois) | https://arxiv.org/abs/2601.14582 | 2026 | Removes permissions from Cedar rules that an access log shows nobody used. Uses SMT solvers. No LLM | No | **Part.** Keeps what the log shows is used | No | Network, live attacker, AI, lessons |
| 10 | **PACE** (Samdaliri, Yao, NJIT) | Spec link gives 404. Found only in search results | 2025 (IEEE BigData) | LLM writes firewall rules after "cybersecurity events." Formal checks before running them. Failed checks go back into the prompt | **Part.** Reacts to events, at one firewall | Not seen | **Part.** Feedback inside the loop. No gate seen | **Could not read the paper.** Do not say more about PACE than this row |
| 11 | **In-Context Autonomous Network Incident Response** (Gao, Hammar, Li) | https://arxiv.org/abs/2602.13156 | 2026 | One small LLM (14B) reads logs and plans recovery steps. Tested on incident logs from papers | **Part.** Recovery from logs, not a live network model | No. Measures recovery speed only | **Part.** Refines its guess within one incident | We have a network model, a math check, and gated lessons |
| 12 | **Hierarchical Agentic Incident Response with Digital-Twin-Validated Attack Inference** (Gao, Chen, Li) | https://arxiv.org/abs/2608.15016 | 2026 | LLM guesses the attack. A copy of the network (digital twin) replays it to check. Agents plan recovery | **Part.** Simulated attacks on a 33-part test network | **Part.** Tests in a copy of the network, not a proof | No | We prove with math on our model instead of trying a replay. Gated lessons |
| 13 | **Self-Evolving Defense (SED)** (Le et al.) | https://arxiv.org/abs/2609.36603 (search summary only) | 2026 | Turns harmful agent runs into lasting security rules, without changing the model. Aims to keep normal tasks working | No. About AI agent misuse | No | **Part.** Learns lasting rules. We did not see a held-out gate | Network attacker, math check, held-out gate |
| 14 | **EVOLVE** (Yang et al.) | https://arxiv.org/abs/2611.02516 | 2026 | Turns security knowledge into guardrail tools that are "inherited, independently audited, and iteratively refined" | No | No | **Part.** "Audited," but the abstract does not say how | Same as above |
| 15 | **Older math-only network checkers:** SecGuru (Microsoft, Z3), Panda et al. (isolation with Z3), Alsaleh et al. (lateral movement checking in SDN) | https://arxiv.org/abs/1409.7687 , https://scitepress.org/Papers/2018/68689/pdf/index.html | 2014-2018 | Use solvers (often Z3) to prove networks are isolated as planned | No | **Part.** Prove isolation rules, not a care list during an attack | No. No AI | These show that Z3 for networks is proven science. We add AI fixes, a live attacker, and learning |
| 16 | **Hospital microsegmentation products** (e.g. Elisity) | https://www.elisity.com/blog/preventing-ransomware-through-microsegmentation-2025-guide-to-zero-trust-network-defense | 2025 | Splits hospital networks into zones. Can "immediately isolate the device" with other security tools | **Yes** (real products) | No. Claims "continuous clinical operations" but shows no proof or test | No. Learns normal traffic, not from failed fixes | We check that care still works before cutting. This is a sales blog, so treat its numbers as claims |
| 17 | **Sentinel-Mesh / SentinelMesh** | https://pypi.org/project/sentinelmesh/ , https://arxiv.org/abs/2509.14956 | 2025-2026 | The name is used by several unrelated things: a watcher for AI agent messages, a "Sentinel Agents" paper, and hackathon security bots | No | No | No | Not about network containment. Not close |

**Searches that found no close match:** "attack containment SMT", "verified incident response", LLM + Z3 network segmentation, Reflexion-style memory in network defense, automated ransomware containment in hospitals with proof that care works. The search tool itself said, more than once, that it found no single paper that combines LLM rule writing, a math reachability check, and protected critical services.

---

## 3. Number checks

| Number on our website | Result | Exact text on the source page |
|---|---|---|
| "deaths among patients already in hospital rise 34–38% when a ransomware attack starts" (Neprash, McGlave, Nikpay 2026) | **CONFIRMED** | Abstract: "Among patients already admitted to the hospital when a ransomware attack begins, in-hospital mortality increases by 34–38 percent." Paper: "Hacked to Pieces? The Effects of Ransomware Attacks on Hospitals and Patients," *American Economic Journal: Economic Policy* 18(1), 2026 |
| "410 healthcare ransomware attacks worldwide in the first half of 2026" (Comparitech) | **CONFIRMED, with a note** | "During the first six months of 2026, the healthcare sector suffered an average of 2.3 ransomware attacks per day." "Of the 410 attacks we recorded in H1 2026, 247 were on hospitals, clinics, and other direct care providers." "All data is derived from our worldwide ransomware tracker." Page updated July 9, 2026 |
| "65 cyberattacks disrupted U.S. patient care since 2022" (HealthExec) | **CONFIRMED, add "at least"** | "Patient care at hospitals in the U.S. has been disrupted at least 65 times since January 2022 by cyberattacks, meaning such incidents happen about once a month, a new report reveals." By Chad Van Alstin, Nov 18, 2026. The report is by the Health Management Academy (HMA). Data ends in September 2026 |

**Notes on the numbers**

- **410:** this counts healthcare **providers and businesses** (businesses include billing companies, makers, and health tech). Most attacks are **not confirmed** by the victim. From the page's breakdown, about 77 were confirmed and 333 were not. Safer website wording: *"410 ransomware attacks on healthcare organizations worldwide in the first half of 2026, as tracked by Comparitech."*
- **65:** say **"at least 65."** HMA says: "The count includes only attacks whose effects on patient care were reported publicly, so the full number is higher." Safer wording: *"At least 65 cyberattacks disrupted patient care at U.S. hospitals from January 2022 to September 2026."*
- The HealthExec page has an anti-bot check. A normal fetch got "403 Forbidden." We opened it in a real browser and read the full text.
- The HealthExec page also has a hacking percentage. **Do not use it.** It sounds like the banned "over 80% of breaches" claim.

---

## 4. Ready-to-use "Related work" paragraph for the paper

> Pairing a language model with a formal checker is an established idea. CloudFix repairs cloud access policies with an LLM and checks each repair with an SMT solver [3]. AutoCedar and RAISE generate access-control policies from plain-English requirements and check them with a verifier [7, 8]. RESTRICTER tightens such policies with solvers alone [9]. PACE checks LLM-written firewall rules before they are enforced [4]. Asadli et al. show that LLM agents with a network verifier repair router misconfigurations better than LLMs alone [5]. Solvers such as Z3 have also long been used to prove that networks are isolated as intended [11]. None of these systems responds to an attacker who is already inside the network. Work on autonomous cyber defense does respond to attackers. Defender agents in the CAGE Challenge remove attackers and block traffic between zones, but losing user services only costs them points [10]. LLM incident-response planners suggest recovery actions from logs and check them for consistency or in a digital twin [12, 13]. A MITRE patent optimizes segmentation against attacker reach while starting from mission needs, but it later relaxes those needs into a trade-off [14]. Hospital microsegmentation products isolate infected devices, but they do not show a proof that clinical services keep working [6]. Finally, agents that learn lasting rules from their own failures are appearing. PRECEPT keeps a revised security rule for coding agents only if new runs show it helps [15], and Self-Evolving Defense and EVOLVE build lasting guardrails for AI agents [16, 17]. AutoPatch brings these three lines of work together for one task. It traps an attacker who is already inside a simulated hospital network. It checks with a solver that every listed patient-care connection still works before any fix is accepted. It keeps a lesson only if the lesson raises the score on a separate gate set. We did not find another system that combines these three things.

**References**

1. ORISE, Presidential SI Challenge FAQ. https://orise.orau.gov/si-challenge/resources/faq.html
2. H. Neprash, C. McGlave, S. Nikpay. "Hacked to Pieces? The Effects of Ransomware Attacks on Hospitals and Patients." *American Economic Journal: Economic Policy* 18(1), 2026. https://www.aeaweb.org/doi/10.1257/pol.20240594
3. B. Hall, O. Ungaro, W. Eiers. "CloudFix: Automated Policy Repair for Cloud Access Control Policies Using Large Language Models." arXiv:2512.09957, 2025. https://arxiv.org/abs/2512.09957
4. M. Samdaliri, Z. Yao. "PACE: Policy Adaptation for Cybersecurity Events through Formal Verification of LLM-Generated Firewall Policies." IEEE BigData 2025. (The author's PDF link gave 404 on Dec 25, 2026. Find another copy before citing.)
5. R. Asadli, B. Hoffman, I. Protogeros, L. Vanbever. "Evaluating Agentic Configuration Repair for Computer Networks." arXiv:2606.06212, 2026. https://arxiv.org/abs/2606.06212
6. Elisity. "Preventing Ransomware Through Microsegmentation: 2025 Guide to Zero Trust Network Defense." July 2, 2025. https://www.elisity.com/blog/preventing-ransomware-through-microsegmentation-2025-guide-to-zero-trust-network-defense
7. A. Vatsa, S. Shome, Y. Zhou, W. Eiers. "AutoCedar: An Agentic Framework for Verifier-Guided Access Control Policy Synthesis." arXiv:2607.03656, 2026. https://arxiv.org/abs/2607.03656
8. Y. Zhou, A. Vatsa, W. Eiers. "RAISE: Reinforcing Access Control Policy Synthesis in LLMs via Symbolic Evaluation." arXiv:2609.33796, 2026. https://arxiv.org/abs/2609.33796
9. "Automatically Tightening Access Control Policies with RESTRICTER." arXiv:2601.14582, 2026. https://arxiv.org/abs/2601.14582
10. TTCP CAGE Working Group. "CAGE Challenge 4." 2024. https://github.com/cage-challenge/cage-challenge-4 ; and Castro et al. "Large Language Models are Autonomous Cyber Defenders." arXiv:2505.04843, 2025. https://arxiv.org/abs/2505.04843
11. A. Panda et al. "Verifying Isolation Properties in the Presence of Middleboxes." arXiv:1409.7687, 2014. https://arxiv.org/abs/1409.7687
12. K. Hammar, T. Alpcan, E. Lupu. "Hallucination-Resistant Security Planning with a Large Language Model." IEEE/IFIP NOMS 2026, arXiv:2602.05279. https://arxiv.org/abs/2602.05279
13. Y. Gao, J. Chen, T. Li. "Hierarchical Agentic Incident Response with Digital-Twin-Validated Attack Inference." arXiv:2608.15016, 2026. https://arxiv.org/abs/2608.15016
14. S. Noel, V. Swarup, K. Johnsgard (MITRE). "Optimizing network microsegmentation policy for cyber resilience." US Patent 12,034,758 B2, 2024. https://patents.google.com/patent/US12034758
15. K. Guo, R. Patir, H. Cai, H. Hu. "PRECEPT: Security Self-Improvement of Coding Agents via Evolving Principles." arXiv:2611.33519, 2026. https://arxiv.org/abs/2611.33519
16. M. N. Le et al. "Self-Evolving Defense: Continual Security Policy Learning for LLM Agents." arXiv:2609.36603, 2026. https://arxiv.org/abs/2609.36603
17. X. Yang et al. "Cumulative and Audited Guardrail Tool Evolution for LLM Agent Safety." arXiv:2611.02516, 2026. https://arxiv.org/abs/2611.02516
18. Comparitech. "Healthcare ransomware roundup H1 2026." Updated July 9, 2026. https://www.comparitech.com/news/healthcare-ransomware-roundup-h1-2026-stats-on-attacks-ransoms-and-data-breaches/
19. C. Van Alstin. "Cyberattacks on hospitals have disrupted patient care 65 times since 2022, report reveals." HealthExec, Nov 18, 2026. https://healthexec.com/topics/health-it/cybersecurity/cyberattacks-hospitals-have-disrupted-patient-care-65-times-2022-report-reveals

Before the paper is final, also read the full text (not just the abstract) of [5], [10], [12], [14], and [15]. These are the ones a judge is most likely to know.

---

## 5. Likely judge questions about novelty, with honest answers

**Q1. "CloudFix and others already use AI plus a math checker. What is new?"**
A: You're right, that loop is not new, and we say so. Those tools fix permission rules or broken settings when nobody is attacking. We use the loop while an attacker is already inside, across a whole hospital network. We also check two things at once: the attacker is cut off, and every listed patient-care link still works.

**Q2. "The CAGE Challenge already has AI agents that stop attackers and keep services up."**
A: Yes, and it is the closest match for stopping attackers. In CAGE, a broken service only costs the agent points, so an agent can still choose to break it. In AutoPatch, a fix that breaks any listed care link is always rejected by the checker. If no safe fix exists, AutoPatch stops and asks a person. CAGE agents also learn by training the model. Our model never changes. Only its written lessons and instructions change.

**Q3. "Learning from failures with a test gate is not new either."**
A: Correct. PRECEPT keeps a rule only if new runs show it helps, and we cite it. It works on code from coding agents, not on network attacks. Our new part is putting all three pieces together for hospitals. We also report the real effect of learning on our final exam, even if it is small or none.

**Q4. "Has anyone used this in a hospital?"**
A: No. It is tested on made-up hospital networks only. The math check proves things about our model of the network, not about a real hospital. Real hospital products already isolate infected machines. Our idea adds a check that care still works before any cut. We have not tested it on real systems.

**Q5. "How hard did you search? Maybe you missed something."**
A: We searched for about 15 topics and read about 20 papers, a patent, and product pages. The list is in our research file. We may have missed something, so we say "we did not find," not "nobody has done it." If a judge knows a system that does all three, we would like to read it.
