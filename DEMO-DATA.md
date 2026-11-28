# Fictional demo dataset

HealthOS starts with two fictional family profiles and fourteen fictional visits. They are seeded into fresh demo accounts and added to older local accounts in an additive migration. The migration matches Mother/Mom/Mum and Father/Dad/Papa relationships or the original `amma`/`appa` IDs. It preserves all other existing profiles and records, avoids duplicate visits, and has a **Restore sample records** action in Settings.

## Amma (Mother)

Profile condition checkboxes selected:
- Diabetes / sugar
- High blood pressure / BP
- Hypothyroidism / thyroid condition
- Knee pain (reported symptom)
- Iron deficiency anaemia

Visits:
1. 3 October 2026 — Dr. Meera — Thyroid function test (TSH) — follow-up 17 October 2026.
2. 5 October 2026 — Dr. Priya — Fasting blood sugar 96 mg/dL, reference range 70–99 mg/dL; BP 126/80 mmHg — follow-up 19 October 2026.
3. 12 October 2026 — Dr. Nandini (Orthopaedics) — knee pain, X-ray review — follow-up 26 October 2026.
4. 19 October 2026 — Dr. Priya — HbA1c 6.7% — follow-up 2 November 2026.
5. 2 November 2026 — Dr. Priya — fasting blood sugar 98 mg/dL; BP 124/78 mmHg — follow-up 16 November 2026.
6. 3 November 2026 — Dr. Farah — complete blood count review, iron deficiency anaemia and fatigue; an additional blood test requested — follow-up 17 November 2026.
7. 27 November 2026 — Dr. Priya — fasting blood sugar 95 mg/dL, reference range 70–99 mg/dL; BP 128/82 mmHg — follow-up 11 December 2026.

## Appa (Father)

Profile condition checkboxes selected:
- Heart condition
- Cataract-related changes
- Lower back pain (reported symptom)
- Hearing difficulty (reported symptom)

Visits:
1. 6 October 2026 — Dr. Suresh (Ophthalmology) — blurred vision and cataract-related changes; eye examination — follow-up 20 October 2026.
2. 7 October 2026 — Dr. Arun (Cardiology) — ECG and prior heart records reviewed — follow-up 21 October 2026.
3. 15 October 2026 — Dr. Anand (Orthopaedics) — lower back pain; lumbar spine X-ray review — follow-up 29 October 2026.
4. 21 October 2026 — Dr. Arun (Cardiology) — ECG and echocardiogram review — follow-up 4 November 2026.
5. 4 November 2026 — Dr. Arun (Cardiology) — ECG review; BP 122/80 mmHg — follow-up 25 November 2026.
6. 8 November 2026 — Dr. Joseph (ENT) — hearing difficulty and hearing test review — follow-up 22 November 2026.
7. 26 November 2026 — Dr. Arun (Cardiology) — ECG review — follow-up 26 December 2026.

For every visit, the test/topic date defaults to the visit date because no different test date was supplied in the demo narratives. No test date is inferred from a prior report unless the sample narrative explicitly supplies one. The profile condition list distinguishes recorded diagnoses/conditions from reported symptoms. All information is fictional and for UI testing only.
