# GVA – Donation cycle: rules and use cases

*For review with Muhammad bhai. Each case says what the system does **now**. Where we need a decision, there is a **Decide** line.*

---

## 1. The three people and what each one sees

| Who | How they sign in | What they see / do |
|---|---|---|
| **Donor (sponsor)** | Mobile app, email + password | Their children, monthly invoices, paid / unpaid months, upload payment slip, complaints |
| **Gaza Team** | Same mobile app, email + password (role "Gaza Team", made by admin in *App Users & Gaza Team*) | List of sponsored children for a month → take a photo of the hand-over → save. Nothing else. |
| **Orphan / guardian** | Same mobile app, **orphan code + 6-digit PIN** (admin makes the PIN in *Orphan Table → child → Give app access*, sends it on WhatsApp) | Month by month: **Received** (with the Gaza Team's photo), **On the way** (sponsor paid, not handed over yet), **Not paid yet**. Can make complaints. **Does not see the donor's name or phone.** |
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
- **Decide:** if a sponsor pays 90,000 but selects only one month, should the extra go to the *next* unpaid months automatically? (Now: it all counts for the month selected.)

### C. Partial payment
Sponsor pays PKR 15,000 for April → April = **Partial**, PKR 15,000 still due, shows in the balance.
- **Decide:** does the Gaza Team hand over a partial amount, or wait until the month is full?

### D. Sponsor skips months (arrears)
Sponsor did not pay May and June. In July:
- July invoice is made automatically.
- Balance = May + June + July = PKR 90,000, "2 old months unpaid".
- Send Reminder page can message them.
- **Decide:** after how many unpaid months does admin call the sponsor / give the child to a new sponsor? (Suggest: reminder after 1 month, call after 2, re-assign after 3.)

### E. Sponsor starts in the middle of a month
Sponsor added on 18 August → **August is invoiced** (full month), first invoice is August.
- **Decide:** full month, or start from the next month? (Now: the month they started counts.)

### F. Sponsor starts later than the month being invoiced
Admin makes invoices for June, but the sponsor started in August → **no June invoice** for that child. The Donation Collection page says "N skipped (sponsor started after this month)", so it is clear why.

### G. Child has no sponsor
Child is "Waiting for sponsor" (or sponsor = N/A) → **no invoice**, nothing due. The Orphan Table filter **Waiting for a sponsor** lists them.

### H. Sponsor changes (child moves to a new sponsor)
Old sponsor's past invoices and payments **stay with the old sponsor**. From the month the new sponsor starts, invoices go to the new sponsor.
- **Decide:** if the old sponsor left unpaid months, does the new sponsor cover them, does GVA cover them, or are they written off?

### I. Sponsor pays for a future month (advance)
Sponsor pays December in October → December is **Paid** before its invoice even exists. When the December invoice is made on 1 December, it already shows Paid.

### J. Orphan says "money not received"
1. Orphan opens the app and sees the month:
   - **Not paid yet** → the sponsor has not paid. The orphan knows it is not the team's fault.
   - **On the way** → the sponsor paid, the Gaza Team has not handed it over yet.
   - **Received** + photo + date → the team handed it over; the photo is the proof.
2. If still unhappy, the orphan taps **New complaint**. It appears in the portal *Complaints* page with an **Orphan** label, and the team replies there.
- **Decide:** maximum days between "sponsor paid" and "handed over in Gaza"? (Suggest 10 days; the Gaza Handover page shows who is still to do.)

### K. Gaza Team uploads the wrong photo
The Gaza Team member can delete their own upload **on the same day**. After that only admin can delete it (Gaza Handover page or Orphan Table).

### L. Money handed over in another currency
The Gaza Team writes the amount and currency (USD, ILS, PKR, EUR) when uploading. This is only a record; the sponsor side stays in PKR.
- **Decide:** fixed amount per child in Gaza (e.g. USD 100), or whatever the transfer gave that month?

### M. One sponsor, many children
Each child has its own invoice each month. The donor app shows all of them; the sponsor can pay for several children in one payment (multi-pay), and the amount is split per child and per month.

### N. Sponsor pays but uploads no slip (bank transfer seen by admin)
Admin adds the donation by hand in the portal → counts the same as an approved slip.

### O. Orphan forgets the PIN / new phone
Admin → Orphan Table → child → **Make new PIN** → old PIN stops working → send the new one on WhatsApp. **Remove access** blocks the login completely. 5 wrong PINs lock that code for 15 minutes.

### P. Complaints from donors
Same Complaints page, label **Donor**. Filter at the top: Everyone / Donors / Orphans.

---

## 4. Open decisions (summary for the meeting)

1. Extra money on one month → move to the next unpaid months automatically? (Case B)
2. Partial month → hand over part, or wait? (Case C)
3. Arrears steps → reminder / call / re-assign after how many months? (Case D)
4. Sponsor starting mid-month → that month or next? (Case E)
5. Sponsor change with unpaid months → who covers? (Case H)
6. Maximum days from "sponsor paid" to "handed over"? (Case J)
7. Amount per child in Gaza → fixed, or per transfer? (Case L)
8. **Donor info for orphans** (the MD file): should the orphan see the sponsor's name or country? (Now: hidden.)
9. **Adoption process changes**: next phase, not in this release.
