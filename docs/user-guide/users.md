# Users

Each person who uses the app has a user. A user owns their activities, sets and sync runs. Users share the exercise list.

Open the page with **Users** in the navigation.

![The users list](images/users-01-list.png)

The list shows one row per user.

- The dot on the left is the Garmin sync status. Grey means a sync is running, green means the last sync worked, red means it failed and a muted blue-grey dot means the user never synced.
- **Garmin key** shows the start of the key. The rest is hidden.
- Type in the search field to narrow the list by name.

## Add a user

1. Press **Add**.
2. Type a **Name**. A name that already exists, ignoring case, is refused.
3. Paste the user's **Garmin key**.
4. Optionally press **Test** to check the key with Garmin. The result says whether Garmin accepted the key, rejected it or did not answer. The test works before you save.
5. Press **Add**.

![The Add user dialog](images/users-02-add.png)

Adding a user does not contact Garmin. The new user's page opens afterwards.

A Garmin key expires after 30 to 365 days, and Garmin emails a reminder. When it expires, replace the key on the user's page.

## The user page

Select a row to open the user's page.

![A user page](images/users-03-detail.png)

The page has three panels.

- **Details.** Change the name or the Garmin key. Each field has a check button that saves it. **Test** checks the typed key, or the saved key when you typed nothing. The saved key shows as a mask, so typing replaces it as a whole.
- **Status.** The sync status, the time of the last sync, the last result and the latest error.
- **Sync runs.** One row per sync, newest first, with the start, duration, status and the number of new and updated activities.

## Sync

The **Sync** button in the title panel syncs the picked user. Only one sync runs at a time, so the button shows "Syncing..." while any user syncs. A sync fetches the activities since the last successful sync, or all of them for a new user. Syncing twice never creates duplicates.

## Remove a user

Press the red minus next to the name on the user page. A dialog asks you to confirm. Removing a user also removes their activities, sets and sync runs for good. The exercises stay.
