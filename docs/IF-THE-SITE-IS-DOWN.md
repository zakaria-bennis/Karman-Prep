# If the site is down

Take it in order. Undoing the last update takes a minute or two and does not touch students' saved work.

## 1. Is it really down?

1. Open **karmanprep.com** on your phone with the wifi off. If it opens, the problem is your internet.
2. Look at which part is broken:
   - **Nothing opens, or every page shows an error:** the site itself. Go to step 2.
   - **Pages open but nobody can sign in:** look at **status.clerk.com** (sign-in).
   - **Signed in, but the portal shows no work or errors:** look at **status.supabase.com** (the data).
   - **Only paying fails:** look at **status.stripe.com** (payments).

If one of those pages says there is a problem, it is theirs. Wait: it comes back by itself, and undoing
our update will not help.

## 2. Did it break just after an update?

**Yes: undo the update.** Do one of these two, not both.

**With the mouse**

1. Sign in at **dash.cloudflare.com**.
2. Open **Workers & Pages**, then **karmanprep**, then **Deployments**.
3. Find the last version from before the trouble began. Press the three dots beside it, then
   **Rollback**.

**With a command**, in the Terminal, inside the Karman Prep folder:

```
npx wrangler rollback --name karmanprep
```

It goes back to the version before the latest one and asks you to confirm. If it asks you to sign in,
run `npx wrangler login` first.

**No, nothing was updated:** look at **cloudflarestatus.com** (the company that runs the site). If it
says there is a problem, wait. If it does not, go to step 4.

## 3. Check it worked

Open karmanprep.com, sign in, and start a quiz. Then **do not put out another update** until the
cause is found: it would bring the problem back.

Undoing an update changes the site only. Accounts, answers, payments and plans stay as they are. If the
update also changed how the data is stored, that part is not undone. If things still look wrong after
going back, go to step 4.

## 4. Who to ask

Open Claude Code on this project and paste this, with the blanks filled in:

> The live site is having trouble. It started at about \_**\_. What I see is \_\_**. The last update went out
> at \_\_\_\_. I have / have not rolled it back. Find the cause. Do not deploy or change the live data
> without asking me.

Add a screenshot if you can. If one of the companies above has the problem, their status page is the
place to follow, and each has a Support or Help link once you are signed in.

## 5. If it lasts more than an hour

Tell families who have a session that day, from your own email. Say that it is down, that their work is
safe, and when you will write again. Sessions can still happen on Zoom.
