# Recording private sessions: cost, words and steps

He said yes on December 30, 2026: "Yes, build it". It is built and switched off; nothing is bought. Prices were looked up on December 30, 2026,
in US dollars, without tax. (The homework drawings are described in `HOMEWORK.md`; pictures of real pages are in `built/`.)

What he has chosen: tutors teach in Karman's Zoom, a paid seat each. A family can watch a private session for 3 months,
then it is deleted. Joining counts as agreeing, as the Terms say. No class recordings for now.

## 1. What 100 recorded hours a month cost

**About $70 a month with four tutors, and nearly all of it is Zoom's seats.** Storage is $1 to $3 of that.

| Each month | Copied to our own storage | Kept in Zoom |
|---|---|---|
| Zoom seats, four tutors, paid monthly | $67.96 | $67.96 |
| Keeping the videos | $0.90 to $3.38 | $10 to $40 |
| Families watching them | $0 | $0 |
| **Total** | **$69 to $71** | **$78 to $108** |

Paid by the year, the four seats are $56.64 a month, about $680 at once. That saves about $11 a month.

**My pick: copy them to our own storage**, then delete them from Zoom. It costs less, families watch inside Karman, and
our own 3-month rule deletes them. Zoom's space then only holds a day or two of video, so the space that comes with one
seat is enough.

**Seats.** Each tutor who teaches needs one. Four tutors is my guess for 100 hours: about 6 hours a week each.

| Tutors | Paid monthly | Paid by the year, a month |
|---|---|---|
| 1 | $16.99 | $14.16 |
| 2 | $33.98 | $28.32 |
| 4 | $67.96 | $56.64 |
| 6 | $101.94 | $84.96 |

**How big the videos are.** After three months there are always 300 hours kept. Nobody can say the exact size before a real
session, so here are three sizes.

| One hour takes | 300 hours take | Our storage, a month | Zoom's storage, a month |
|---|---|---|---|
| 200 MB (Zoom's own estimate) | 60 GB | $0.90 | $10 |
| 400 MB (Zoom's figure for another of its products) | 120 GB | $1.80 | $40 |
| 750 MB (the most a Zoom user reported as usual) | 225 GB | $3.38 | $40 |

- In the first month it is a third of this, in the second two thirds.
- One view of each session is assumed. Zoom can save several views at once, and each one adds its own size.
- Zoom's column takes away the 40 GB that come with four seats. Past the space bought, Zoom charges by the highest
  day of the month, $0.50 to $1.50 a GB. Our storage charges by the average.
- Cloudflare's first 10 GB a month are free. I did not count them, because our pictures and films may already use them.
- Watching costs nothing extra: Cloudflare does not charge for sending video out, and the requests stay far inside
  what its $5 plan includes.

**Not counted:** tax, and the AI that reads the transcript to draft the recap.

**Where the prices are from** (read through a search tool on December 30, 2026; look at each page once more before paying)

- Zoom seats: $16.99 a month, or $14.16 a month paid by the year, 10 GB each. [zoom.us/pricing](https://zoom.us/pricing)
- Zoom's extra space: 30 GB $10, 200 GB $40, 1 TB $100 a month. [Cloud recording storage capacity](https://support.zoom.com/hc/en/article?id=zm_kb&sysparm_article=KB0067670)
- Our storage: $0.015 a GB a month, nothing for sending it out. [Cloudflare R2 pricing](https://developers.cloudflare.com/r2/pricing/)
- Requests: 10 million a month included. [Cloudflare Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/)
- Sizes: [Zoom's estimate](https://community.zoom.com/t5/Zoom-Meetings/recording-limit-for-users/m-p/248), [Zoom's other product](https://support.zoom.com/hc/en/article?id=zm_kb&sysparm_article=KB0057885), [a user's report](https://community.zoom.com/meetings-2/zoom-recording-size-29860)

## 2. Words for the Terms and the privacy policy

**A draft. A lawyer should read it before it goes live: many students are under 18, and the rules on recording differ
by state.** It goes live together with the recording, not before.

**Terms, session recordings**

> We hold private sessions and live classes on Zoom, and we record them. Zoom tells everyone in the session that it is
> being recorded. By joining, the student agrees to be recorded, and so does a parent or guardian for a student under 18.
>
> The student, and the parents linked to the student's account, can watch a private session in Karman for 3 months. Then
> we delete the video. The student's tutor and our staff can also watch it, to check the teaching. We don't share
> recordings of classes with families.
>
> We use the written transcript to draft the recap and to choose homework. For private sessions, the tutor reads the
> recap before we send it.
>
> Please don't copy, post or share a recording.

**Privacy policy, what we collect**

> When a session is held on Zoom: its video and sound, a written transcript, and the times each person joined and left.

**Privacy policy, how we use it**

> Families watch private sessions again, and we check the quality of the teaching. An AI provider that works for us reads
> the transcript to draft the recap and choose homework.

**Privacy policy, how long we keep it**

> We delete the video of a private session 3 months after the session. We delete it sooner if you ask us to delete the
> student's account.

**Still open in these words** (what is built follows my picks)

1. How long the transcript is kept. My pick: 3 months, like the video. The recap stays.
2. How long a class's video is kept, since families don't watch it. My pick: delete it once its transcript is read.
3. Whether the tutor and our staff may watch. The draft says yes.

**For the lawyer**

1. Is joining enough for a student under 18, or must a parent say yes first?
2. What do we do when a parent says no?
3. May an AI provider read the transcript of a session with a minor in it?
4. Is 3 months right, and what must we keep or delete when someone asks?

## 3. What only he can do in Zoom

Step 2 is the first one that costs money. Do it when he is ready. Zoom moves its menus, so a name may differ a little.

**The account, at zoom.us, signed in as Karman's owner**

1. Open **Plans and Billing** and check that the account is on **Workplace Pro**, or a bigger plan.
2. Buy one seat for each tutor who will teach.
3. Open **Users**, add each tutor by email, and give each one a seat. Each tutor accepts Zoom's email.
4. Open **Account Settings**, then **Recording**, and turn on **Cloud recording**.
5. On the same page, turn on **Create audio transcript**.
6. On the same page, turn on **Automatic recording**, and choose **Record in the cloud**.
7. Choose one view only: the speaker with the shared screen. More views take more space.
8. Press the small lock beside each of these, so no tutor turns one off by accident.
9. Leave on the notice that tells everyone they are being recorded.

**The connection, at marketplace.zoom.us**

10. Choose **Develop**, then **Build App**, then **Server-to-Server OAuth**. This is a second app, only for Karman's own
    account. The one registered on December 29 stays for outside tutors.
11. Name it "Karman sessions", and type your name and email where it asks.
12. Under **Scopes**, tick these two: `cloud_recording:read:list_user_recordings:admin` and
    `cloud_recording:delete:meeting_recording:admin`. Zoom adds the ones for step 13 by itself.
13. Under **Event Subscriptions**, add the address `https://karmanprep.com/api/webhooks/zoom`, and tick these
    messages: joined, left, meeting ended, joined the waiting room, waiting for the host. The site looks for
    recordings by itself every hour.
14. Put the app's keys into the website's secret settings. Never in a chat, an email or a file.
15. Press **Activate**.

**On Cloudflare, once**

- A private storage named `karmanprep-session-recordings`, with no public address. Free to make.

**The site's secret settings, by name**

- `ZOOM_ACCOUNT_ID`, `ZOOM_CLIENT_ID`, `ZOOM_CLIENT_SECRET`, `ZOOM_WEBHOOK_SECRET`: from the app in step 10.
- `SESSION_RECORDINGS_SECRET`: any long random text. We can make it with him.
- `SESSION_RECORDINGS`: the switch. It is turned on last, together with the new words above.

Each tutor also connects their seat in Karman's Zoom once, in Account. Their sessions' rooms and transcripts come
through that connection.

**The trial**

16. Hold one 10-minute session with a grown-up as the student. Arrive late, leave, and come back.
17. Tell us it is done. We check the times, the video, its real size and the transcript before any family sees it.

**For outside tutors, whenever he likes:** send the app of December 29 to Zoom for review. Zoom staff have said the security
part takes about two weeks, and some people wait longer. It costs nothing that I found, and nothing above waits for it.
