# GVA – Donation cycle: rules and use cases

*For review with Muhammad bhai. Each case says what the system does **now**. Where a decision was needed, we picked a safe default and built it — marked **Default (please confirm)**. Section 4 is the one-page sheet to confirm or change.*

---

## 1. The three people and what each one sees

| Who | How they sign in | What they see / do |
|---|---|---|
| **Donor (sponsor)** | Mobile app, email + password | Their children, monthly invoices, paid / unpaid months, upload payment slip, complaints |
| **Gaza Team** | Same mobile app, email + password (role "Gaza Team", made by admin in *App Users & Gaza Team*) | List of sponsored children for a month → take a photo of the hand-over → save. Nothing else. |
| **Orphan / guardian** | Same mobile app, **orphan code + 6-digit PIN** (admin makes the PIN in *Orphan Table → child → Give app access*, sends it on WhatsApp) | Month by month: **Received** (with the Gaza Team's photo), **On the way** (sponsor paid, not handed over yet), **Not paid yet**. Sees **"Your sponsor is Imran from Faisalabad"** — first name and city only, never surname, phone or email. Answers **tasks** from the team (letter, school result, photo). Can make complaints. |
| **Admin (portal)** | Web portal | Everything. Month-based: *This month → Donation Collection / Gaza Handover*, *Orphans → Orphan Table*. |

---

## 2. The basic rules (one month)

1. **Monthly amount:** each child has a monthly amount. Default **PKR 30,000**.
2. **Invoice:** on the **1st of every month** the system makes one invoice per sponsored child, automatically. No button needed. (The old "Create invoices for all" button still works and never makes a double invoice.)
3. **Who gets an invoice:** a child gets that month's invoice only if
   - it has a **real sponsor** (not "N/A" / "No sponsor"), **and**
   - the sponsor had **started by that month** (sponsor's start date is in that month or earlier).
4. **Paid / Partial / Unpaid** for a month:
   - **Paid** = at least **PKR 27,000** of the 30,000 received (90%, allows small bank charges)
   - **Partial** = something received, but less than 27,000
   - **Unpaid** = nothing received
5. **Old months unpaid (arrears):** every unpaid month before this one is added to the **balance due**. The Orphan Table shows "PKR 60,000 · 2 old months unpaid", and the donor sees the same in the app.
6. **Payment counts only after approval:** a slip uploaded by a donor is *Pending* until admin approves it. Rejected slips never count.
7. **Hand-over in Gaza:** after the sponsor's money is in, the Gaza Team hands the money to the family and uploads a photo. Only then does the orphan see **Received**.

---

## 3. Use cases

### A. Normal month
Sponsor pays PKR 30,000 for March, slip approved → March = **Paid** → Gaza Team hands over, uploads photo → orphan sees **March: Received** with the photo.

### B. Sponsor pays for several months at once
Sponsor pays PKR 90,000 and selects Jan, Feb, Mar → the system splits it equally, **30,000 to each month** → all three Paid.
- **Default (please confirm):** if a sponsor pays 90,000 but selects only one month, the money is used in this order: (1) the month they selected, (2) the **oldest unpaid months**, (3) the **next months in advance**. Nothing piles up on one month. The app tells the donor this on the payment screen.

### C. Partial payment
Sponsor pays PKR 15,000 for April → April = **Partial**, PKR 15,000 still due, shows in the balance.
- **Default (please confirm):** the Gaza Team **waits** until the month is full. The Gaza Handover page shows such a child as "Sponsor paid part · wait".

### D. Sponsor skips months (arrears)
Sponsor did not pay May and June. In July:
- July invoice is made automatically.
- Balance = May + June + July = PKR 90,000, "2 old months unpaid".
- Send Reminder page can message them.
- **Default (please confirm):** 1 month behind → **send a reminder**; 2 months → **call the sponsor**; 3 or more → **find a new sponsor?** The Orphan Table shows this "Next:" step next to each child.

### E. Sponsor starts in the middle of a month
Sponsor added on 18 August → **August is invoiced** (full month), first invoice is August.
- **Default (please confirm):** no change — the month they started counts as a full month.

### F. Sponsor starts later than the month being invoiced
Admin makes invoices for June, but the sponsor started in August → **no June invoice** for that child. The Donation Collection page says "N skipped (sponsor started after this month)", so it is clear why.

### G. Child has no sponsor
Child is "Waiting for sponsor" (or sponsor = N/A) → **no invoice**, nothing due. The Orphan Table filter **Waiting for a sponsor** lists them.

### H. Sponsor changes (child moves to a new sponsor)
Old sponsor's past invoices and payments **stay with the old sponsor**. From the month the new sponsor starts, invoices go to the new sponsor.
- **Default (please confirm):** the old unpaid months **stay with the old sponsor**. The new sponsor pays only from their own start month. GVA decides case by case whether to cover or write off the old months.

### I. Sponsor pays for a future month (advance)
Sponsor pays December in October → December is **Paid** before its invoice even exists. When the December invoice is made on 1 December, it already shows Paid.

### J. Orphan says "money not received"
1. Orphan opens the app and sees the month:
   - **Not paid yet** → the sponsor has not paid. The orphan knows it is not the team's fault.
   - **On the way** → the sponsor paid, the Gaza Team has not handed it over yet.
   - **Received** + photo + date → the team handed it over; the photo is the proof.
2. If still unhappy, the orphan taps **New complaint**. It appears in the portal *Complaints* page with an **Orphan** label, and the team replies there.
- **Default (please confirm):** **10 days**. On the Gaza Handover page a child waiting more than 10 days gets a red **Late** label, goes to the top of the list, and is counted in the "Late (over 10 days)" box.

### K. Gaza Team uploads the wrong photo
The Gaza Team member can delete their own upload **on the same day**. After that only admin can delete it (Gaza Handover page or Orphan Table).

### L. Money handed over in another currency
The Gaza Team writes the amount and currency (USD, ILS, PKR, EUR) when uploading. This is only a record; the sponsor side stays in PKR.
- **Default (please confirm):** no change — the Gaza Team writes whatever amount the transfer gave that month.

### M. One sponsor, many children
Each child has its own invoice each month. The donor app shows all of them; the sponsor can pay for several children in one payment (multi-pay), and the amount is split per child and per month.

### N. Sponsor pays but uploads no slip (bank transfer seen by admin)
Admin adds the donation by hand in the portal → counts the same as an approved slip.

### O. Orphan forgets the PIN / new phone
Admin → Orphan Table → child → **Make new PIN** → old PIN stops working → send the new one on WhatsApp. **Remove access** blocks the login completely. 5 wrong PINs lock that code for 15 minutes.

### P. Complaints from donors
Same Complaints page, label **Donor**. Filter at the top: Everyone / Donors / Orphans.

### Q. Tasks for orphans (letters, school results, photos)
1. Admin → *Orphans → Tasks* → **New task** → choose some children (type codes, e.g. OR575, OR140) or a whole list → write the task, optional due date → tick **Share with the sponsor** or not.
2. The child sees it in the app under **Tasks**, writes an answer and/or attaches a photo or PDF → **Send to the team**.
3. Admin sees it under **To check** → **Approve**, or **Send back** with a note (the child sees the note and answers again).
4. If shared: after approval the **sponsor sees it** on the child's page in the app, under "From {child's first name}". Other donors never see it. Team-only tasks are never shown to the sponsor.

### R. What the orphan knows about the sponsor
Only the sponsor's **first name and city** (e.g. "Imran from Faisalabad"). If there is no real sponsor, nothing is shown. Phone, email and surname are never shown.

---

## 4. Decisions sheet — for Muhammad bhai to confirm

All of these are **already built** with the default below. Tick ✔ to keep it, or write the change.

| # | Question | Default built now | ✔ / change |
|---|---|---|---|
| 1 | Sponsor pays more than the month selected | Selected month → oldest unpaid months → next months in advance (Case B) | |
| 2 | Partial month | Gaza Team waits until the month is full (Case C) | |
| 3 | Sponsor behind on payments | 1 month: reminder · 2: call · 3+: find a new sponsor (Case D) | |
| 4 | Sponsor starts mid-month | That month counts, full amount (Case E) | |
| 5 | Sponsor changes with unpaid months | Old months stay with the old sponsor; GVA decides case by case (Case H) | |
| 6 | Days from "sponsor paid" to "handed over" | 10 days, then marked **Late** (Case J) | |
| 7 | Amount handed over in Gaza | Whatever the transfer gave, recorded by the Gaza Team (Case L) | |
| 8 | What the orphan sees about the sponsor | First name + city only (Case R) | |
| 9 | Tasks for orphans (the MD file) | Team gives tasks → child answers with text/photo → admin approves → sponsor sees it if shared (Case Q). First version — please send the MD file so we can match it. | |
| 10 | Adoption process changes | Next phase, not in this release | |

---

## 5. How the team deals with donors and orphans (day to day)

**Every month**
1. **1st:** invoices are made automatically. Nothing to do.
2. **During the month:** *This month → Sponsorship Approvals* — approve or reject donor slips. Bank transfers without a slip: add them by hand (Case N).
3. **Around the 10th:** *This month → Send Reminder* — remind sponsors who have not paid. Follow the "Next:" step in the Orphan Table (reminder / call / new sponsor).
4. **After money is in:** Gaza Team hands over and uploads the photo. Check *Gaza Handover* — anything **Late** (over 10 days) gets chased first.
5. **Weekly:** *Donors → Complaints* (donors and orphans) and *Orphans → Tasks → To check*.

**Dealing with a donor**
- Always answer complaints in the app, so there is a record.
- If they ask "where did my money go?" → the child's page shows each month and the hand-over photo.
- If they stop paying → reminder, then a call, then (after 3 months) talk about moving the child to a new sponsor.
- Never share the orphan's family phone with the donor; letters and photos go through **Tasks**.

**Dealing with an orphan / guardian**
- Give app access from the Orphan Table (code + PIN on WhatsApp). New PIN if they forget it.
- "Money not received" → check the month: *Not paid yet* (sponsor's side), *On the way* (Gaza Team's side), *Received* (photo is the proof). Reply in the complaint.
- Ask for a thank-you letter, school result or photo through **Tasks**; approve good answers so the sponsor sees them.
- Never share the sponsor's phone, email or surname with the family.
