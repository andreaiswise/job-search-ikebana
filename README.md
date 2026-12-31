# Application Garden

A paper-cut ikebana arrangement that grows one stem for every job application you send.

Every company you apply to becomes a flower species, and every application adds a stem. The arrangement rebalances itself each time it grows. The site always opens by day. Tap the moon for **"dark" mode** and the flowers from applications that ended in a rejection wilt, brown and drop their petals onto the table. Applications still waiting on an answer are half-wilted: they're fading, but not gone yet.

The point is to reward the work of applying, whatever the outcome.

Visitors never see company names. Each company is replaced by a scrambled code before anything leaves the server.

## How it works

```
your Google Sheet  ──(once a day)──>  a small script inside   ──>  a scheduled job  ──>  a saved file  ──>  the website
   (private)                          your sheet: keeps only        on Vercel            (no names)
                                      scrambled code, date,
                                      rejected yes/no
```

- **Your sheet stays private.** A small script that lives inside your own sheet strips each row down before anything leaves it. Company names, roles and notes never leave your Google account.
- **It's read once a day**, at 6 a.m. Eastern by default. The site then shows the same bouquet to everyone until your sheet changes.
- **Every application counts.** The arrangement holds every row in your tracker, so it gets fuller the longer the search goes on. Start your sheet on the day your search started.
- **Before you connect a sheet**, the site shows a made-up sample garden, so you can see it working straight away.

## Make your own

You need a Google account, a free [GitHub](https://github.com) account and a free [Vercel](https://vercel.com) account. You don't need to write any code, and you don't need Google Cloud.

### 1. Set up your tracker sheet

Make a Google Sheet with a tab named **Applications**. Its first row should have at least these three columns:

| Column | What goes in it |
|---|---|
| **Company** | The company name. Anything in parentheses is ignored, so "Acme (via an agency)" counts as Acme. |
| **Applied** | The date you applied. |
| **Status** | Anything you like. A status containing "not selected", "rejected", "declined", "no longer" or "filled" (as in "Position filled") counts as a rejection. Anything else counts as still waiting. |

You can add any other columns you want, such as role, notes or contacts. They never leave your sheet.

There's a starter file in [`template/job-tracker-template.csv`](template/job-tracker-template.csv). In Google Sheets, choose **File → Import** to use it.

### 2. Add the script to your sheet

1. In your sheet, choose **Extensions → Apps Script**.
2. Delete what's in the editor, paste in the whole of [`apps-script/Code.gs`](apps-script/Code.gs), and save.
3. Choose **Deploy → New deployment**. Click the gear and pick **Web app**. Set **Execute as** to **Me** and **Who has access** to **Anyone**, then choose **Deploy**.
4. Google asks you to allow the script to read your sheet (only this one sheet, because of the `@OnlyCurrentDoc` line at the top of the script). Allow it. (It may warn that the app isn't verified, because you made it yourself. Choose **Advanced**, then go to the project.)
5. Copy the **Web app URL** it shows you. You'll need it in step 4.

"Anyone" means anyone with that long address can see what the script returns: only scrambled codes, dates and rejected flags, the same things the public website shows. The script makes its own secret for scrambling names and keeps it inside your sheet's script, so the codes can't be traced back to companies.

### 3. Copy this project and put it on Vercel

1. Fork this repository on GitHub. That gives you your own copy.
2. In Vercel, choose **Add New → Project** and import your copy. Leave every setting as it is and choose **Deploy**.
3. In the project, open **Storage**, create a **Blob** store and connect it to the project. This is where the daily snapshot is saved. Then open the store, copy its address (it looks like `https://xxxx.public.blob.vercel-storage.com`), and put it in `vercel.json` in place of the one there, so the page can load the snapshot straight from storage. Until you do, the page falls back to `/api/garden`, which is a little slower.

At this point the site works and shows the sample garden.

### 4. Connect your sheet

In your Vercel project, open **Settings → Environment Variables** and add:

| Name | Value |
|---|---|
| `SHEET_SCRIPT_URL` | the Web app URL from step 2 |
| `CRON_SECRET` | optional: any long random phrase. If set, only Vercel's scheduler can trigger the daily read. |

Then **redeploy** the project. Your garden grows from your own sheet the next morning. To see it right away, visit `/api/refresh` on your site once (only works if you didn't set `CRON_SECRET`).

To change the time of the daily read, edit the schedule in [`vercel.json`](vercel.json). It's in UTC, and `0 11 * * *` means 11:00 UTC every day.

If your tab or columns have different names, change them at the top of the script in your sheet, then choose **Deploy → Manage deployments**, edit the deployment and pick **New version**.

## Keep your sheet up to date with Claude (optional)

Instead of typing every application into your sheet, you can have Claude read your email each morning and do it for you:
it adds a row when a "thanks for applying" email arrives, and changes the status when a rejection, an interview request
or an offer comes in. The garden then grows on its own.

You need a Claude plan that includes scheduled tasks, and the **Gmail** and **Google Sheets** connectors turned on in Claude
(Settings → Connectors).

1. Open [`prompts/daily-tracker-update.md`](prompts/daily-tracker-update.md) and copy everything below its line.
2. Fill in the three things in angle brackets: your sheet's name, its link, and your email address.
3. In Claude, ask it to make a scheduled task that runs that prompt every morning, and paste the prompt in. For example:
   *"Make a scheduled task that runs every day at 5:30 a.m. with this prompt:"* followed by the prompt.
4. Run it once by hand and check the rows it wrote. Each run ends with a short summary of what changed.

Things to know:
- **Time it before the site reads your sheet.** The site reads your sheet once a day at the time set in `vercel.json`
  (6 a.m. Eastern by default). Schedule Claude's update a little earlier, so the morning's changes show up the same day.
- **Your edits win.** The prompt tells Claude never to overwrite what you typed, never to delete rows, and never to touch
  formulas. It only adds and updates from what the emails clearly show.
- **Rejections must say "Not selected".** The site counts a row as a rejection when its status contains "not selected",
  "rejected", "declined" or "no longer", so the prompt uses "Not selected" for every kind of rejection.
- **Privacy.** Claude reads your email inside your own Claude account. Nothing from your email reaches the website: the
  sheet's script still strips every row down to a scrambled code, a date and a rejected flag.
- If your columns or status words differ from the starter template, edit the prompt to match before you paste it.

## The About panel

The page has an **ⓘ** button that explains what visitors are looking at. To change its wording, edit the text inside `<dialog id="about">` in `public/index.html`. To add a "grow your own" link to your GitHub copy, put its address in `REPO_URL` near the bottom of the same file.

## Previewing

Add `?n=10` to the address to see the garden as it stood after your first 10 applications.

## What's in here

- `public/index.html`: the page. It holds the flower library, the arrangement, and day and night.
- `apps-script/Code.gs`: the script that goes inside your sheet and strips it down to scrambled codes, dates and rejected flags.
- `api/refresh.js`: the daily job that asks your sheet's script for the latest list and saves it.
- `api/garden.js`: gives the page the latest saved snapshot, or the sample garden.
- `lib/sample-data.js`: the made-up sample garden.
- `template/`: a starter tracker sheet.
- `prompts/daily-tracker-update.md`: an optional prompt for a Claude scheduled task that keeps your sheet up to date from your email.

## Credits

The paper-cut flower library and arrangement were made for this project. Early experiments drew on techniques from [nonflowers](https://github.com/LingDong-/nonflowers) by Lingdong Huang (MIT license).

MIT license: use it, change it, and grow your own.

## Why it loads instantly

Drawing 40-plus paper-cut stems takes a phone a few seconds, so visitors don't have to wait for it. Once a day, a scheduled
GitHub job (`.github/workflows/snapshot.yml`) opens the page in an invisible browser, lets the arrangement draw, and saves a
finished picture for each screen shape (phone, tablet, computer) in `public/snap/`. Visitors see that picture right away;
the live, animated version is built quietly underneath and takes its place without any visible change, ready for dark mode.

The arrangement is composed at one of three fixed sizes and scaled to fill the screen, so on an unusual screen shape the
edges of the wall or table may be trimmed a little.

If you make your own: set a repository variable named `GARDEN_URL` to your site's address followed by `/garden.json`, and
the job will run on its own each day. You can also run it any time from the Actions tab ("Daily pictures" → "Run workflow").

## iPhone Home Screen widget

The garden can also live on an iPhone Home Screen, as a widget that shows the same arrangement as the site and changes when it does.

It needs no extra server work: the widget just shows the daily pictures in `public/snap/`, the same ones the page shows first.

- **Once a day:** the site reads your sheet at 11:00 UTC and draws new pictures a little later. After that time each day, the widget checks `public/snap/stamp.txt`, a short code that changes whenever the pictures change. As soon as it sees a new code it downloads that day's picture, then stops checking until the next day. The refresh button checks right away.
- **Which picture:** every size uses `wide.jpg`, the only snapshot with open wall above the tallest stem. Taller sizes fill the extra room with more of the picture's own wall.
- **What it shows:** small is the picture alone. Medium and larger add the date on the table below the dish and a refresh button.
- **Privacy:** the widget only sees what the public site shows. No company names, and nothing from your sheet.

The widget here was made with Claude's iPhone widgets feature (it needs the Claude app on iOS 26.4 or later). To make your own, ask Claude for a widget that shows `https://<your site>/snap/wide.jpg` and updates once a day when `https://<your site>/snap/stamp.txt` changes. Any widget app that can show a picture from a web address will also work, such as Scriptable.
