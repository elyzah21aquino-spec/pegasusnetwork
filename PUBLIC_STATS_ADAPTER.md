# Public player statistics adapter

The Player Profile (`player.html`) and Leaderboards (`leaderboards.html`) pages are frontend-ready, but this source package does not include an authoritative public player statistics service. They deliberately render an unavailable state until the existing deployment provides `window.PEGASUS_PUBLIC_STATS`.

This is an optional read-only frontend contract. It must call the network's trusted public statistics API or a server endpoint that exposes only fields approved for public display. Do not put database service keys, private staff data, punishment details, email addresses, or other private account information in this adapter.

## Contract

```js
window.PEGASUS_PUBLIC_STATS = {
  getLeaderboard: async ({ query, page, pageSize }) => ({
    metricLabel: 'Confirmed metric label',
    total: 0,
    pageCount: 1,
    rows: [
      // Only actual records returned by the authoritative service.
      { rank: 1, username: 'ConfirmedIGN', statValue: 0, avatarUrl: 'https://…' }
    ]
  }),
  getPlayerProfile: async (username) => ({
    username,
    displayName: username,
    avatarUrl: 'https://…',
    role: 'Public rank, if available',
    joinedAt: null,
    bio: '',
    stats: [{ label: 'Confirmed metric', value: 0 }],
    activity: [{ title: 'Public activity title', createdAt: 'ISO-8601 timestamp' }]
  })
};
```

The values above describe the expected shape only; they are not seeded data. The frontend accepts only Minecraft-style usernames (`1–16` letters, numbers, or underscores), displays strings through `textContent`, and only loads HTTPS avatar URLs. It caps page size, profile stats, and activity items before rendering.

## Required service behavior

- `getLeaderboard` should apply `query`, `page`, and `pageSize` server-side and return a consistent `pageCount` and `total` for the same filtered result set.
- `getPlayerProfile` should return only public profile fields for the requested player. Do not return staff-only or private account metadata.
- Return an empty `rows` array for an empty ranking; do not fill gaps with sample players.
- Reject or omit invalid usernames and malformed statistic values rather than guessing.
- Use HTTPS for avatar URLs. The UI falls back to its initials avatar if an image is missing or fails to load.
- The frontend does not treat the absence of a provider as a failure of authentication or the rest of the website.

Load the provider after the existing site bootstrap and before `js/public-stats-ui.js` on `player.html` and `leaderboards.html`. Do not initialize a second Supabase client to provide this interface.
