import type { Onboarding } from "./api";

export type Tip = {
  id: string;
  title: string;
  body: string;
  action?: { label: string; href: string };
  used?: keyof Onboarding["used"];
};

export const tips: Tip[] = [
  {
    id: "home-screen",
    title: "Put Orbis on your phone’s home screen",
    body: "Open Orbis in your phone’s browser and choose Install, or Add to Home Screen on iPhone, to open it full screen like any other app.",
  },
  {
    id: "bookmarks",
    title: "Save posts for later",
    body: "Choose Save post in a post’s … menu to keep it. Find what you’ve saved in the Bookmarks tab on the homepage.",
    action: { label: "Open bookmarks", href: "/?tab=bookmarks" },
  },
  {
    id: "spoilers",
    title: "Hide spoilers behind a warning",
    body: "Use the eye button when you write a post, comment, or forum reply to hide it until readers choose to show it. Add a short note like “Final boss” so people know what it’s about.",
  },
  {
    id: "community-forums",
    title: "Talk it through in the forum",
    body: "Every community has a Forum tab for longer conversations. Pick a category, start a thread, and quote a reply to answer someone directly.",
  },
  {
    id: "steam",
    title: "Bring your Steam games into Orbis",
    body: "Connect Steam to add your games, playtime, and achievements to your library. Friends and community members can also see what you’re playing.",
    action: { label: "Connect Steam", href: "/settings?tab=connections" },
    used: "steam",
  },
  {
    id: "people-you-may-know",
    title: "Find people you may know",
    body: "Orbis suggests people who share friends, communities, or titles with you. They’re at the top of the Friends panel, and all of them are on the friend requests page.",
    action: { label: "See suggestions", href: "/requests" },
  },
  {
    id: "pins",
    title: "Pin a post to the top",
    body: "Open the … menu on a post on your profile and choose Pin to keep it at the top. Community owners and admins can pin a post in their community too, like its rules.",
    action: { label: "Open your profile", href: "/profile" },
  },
  {
    id: "two-factor",
    title: "Turn on two-factor sign-in",
    body: "Ask for a code from an authenticator app on your phone whenever you log in with your password, so a leaked password isn’t enough to get into your account.",
    action: { label: "Open Security", href: "/settings?tab=security" },
    used: "twoFactor",
  },
  {
    id: "search",
    title: "Search everything from anywhere",
    body: "Press ⌘K (Ctrl+K on Windows) or / to search people, communities, posts, tags, titles, and your library without leaving the page.",
  },
  {
    id: "folders",
    title: "Group communities into folders",
    body: "In the rail on the left, drop one community onto another to put them in a folder. Drag them to change the order, too.",
    used: "folders",
  },
  {
    id: "connections",
    title: "Log in with Discord or Twitch",
    body: "Connect Discord or Twitch to log in with one click. With Twitch connected, friends can see when you’re live.",
    action: { label: "Connect an account", href: "/settings?tab=connections" },
    used: "connections",
  },
  {
    id: "status",
    title: "Let friends know if you’re around",
    body: "Click your picture in the top right to set yourself as Online, Idle, or Busy, or to appear offline.",
  },
  {
    id: "feed-view",
    title: "Make the feed yours",
    body: "Use Filter feed to show or hide posts and library updates, and switch to Compact view to see more at a glance.",
  },
  {
    id: "mentions",
    title: "Mention people with @",
    body: "Type @ and a username in a post or comment to tag someone. They get a notification if they can see where you posted it.",
  },
  {
    id: "hashtags",
    title: "Group posts with hashtags",
    body: "Add a hashtag like #frieren to a post, comment, or forum reply. Open one to see everything public that uses it, and follow it to get matching posts in your feed.",
    action: { label: "See trending tags", href: "/?tab=trending" },
  },
  {
    id: "edit-delete",
    title: "Fix a typo or take something down",
    body: "Open the ⋯ menu on your post, or use Edit under your comment, to change or delete it. If you run a community, you can delete anything posted in it.",
  },
  {
    id: "edit-history",
    title: "See what changed in an edit",
    body: "Click “edited” next to the time on a post, comment, or forum reply to see its earlier versions and when each one was posted.",
  },
  {
    id: "twitch-clips",
    title: "Watch Twitch clips on Orbis",
    body: "Communities and people with Twitch connected have a Clips tab with their most-watched clips. To hide yours, go to Connections in your settings.",
    action: { label: "Open Connections", href: "/settings?tab=connections" },
  },
  {
    id: "community-discord",
    title: "Show your community’s Discord server",
    body: "If you run a community, connect its Discord server once on the Bot page, under Settings. Show how many people are online, add a Join button, and pick the channels Orbis posts to.",
  },
  {
    id: "community-discord-channel",
    title: "Send your community’s posts to Discord",
    body: "If you run a public community, connect Discord on the Bot page, under Settings, then pick a feed channel. New posts and library updates show up there with a link back to Orbis.",
  },
  {
    id: "community-links",
    title: "Link your community’s other places",
    body: "If you run a community, add its X, YouTube, Kick, and other links under Links in the community’s settings. They show as icons on the cover photo.",
  },
  {
    id: "library-dock",
    title: "Update your library from any page",
    body: "Pull up the bar at the bottom of the screen to change what you’re playing without leaving the page.",
  },
  {
    id: "reposts",
    title: "Repost or quote what you enjoy",
    body: "Use the repost button under a public post or library update to share it on your wall or in a community, or quote it to add your own words. Click the count to see who shared it.",
  },
  {
    id: "keyword-filters",
    title: "Hide words you’d rather not see",
    body: "Add keyword filters in Privacy settings to collapse posts and comments that mention them. To mute or block someone, open the … menu on their profile.",
    action: { label: "Open Privacy", href: "/settings?tab=privacy" },
  },
  {
    id: "weekly-charts",
    title: "See this week’s top games",
    body: "Charts in the Catalog ranks the most popular games every week, with arrows for what moved up or down. Use the download button to save a chart as an image to share.",
    action: { label: "Open charts", href: "/library?tab=charts" },
  },
  {
    id: "library-calendar",
    title: "See what’s coming out",
    body: "Calendar in the Catalog shows when the games you plan to play come out. Switch between a month grid and a week list.",
    action: { label: "Open calendar", href: "/library?tab=calendar" },
  },
  {
    id: "explore-friends",
    title: "Join your friends’ communities",
    body: "Explore shows the communities your friends joined that you haven’t yet, and lets you sort them and hide the ones you’re already in.",
    action: { label: "Open Explore", href: "/explore" },
  },
  {
    id: "notification-settings",
    title: "Choose which notifications you get",
    body: "The Notifications tab in Settings lets you turn off each kind of notification, like game releases, mentions, or reposts, and turn off pop-ups on this device.",
    action: { label: "Open Notifications", href: "/settings?tab=notifications" },
  },
  {
    id: "chart-discussions",
    title: "Talk about the weekly chart",
    body: "Every weekly chart has its own discussion under the list. Share what you think of this week’s picks, or look back at earlier weeks.",
    action: { label: "Join the discussion", href: "/library?tab=charts#discussion" },
  },
  {
    id: "community-discord-charts",
    title: "Post the weekly chart to Discord",
    body: "If you run a community, connect Discord on the Bot page, under Settings, then pick a channel for the weekly chart. Every Monday, the games chart is posted there with your message.",
  },
  {
    id: "profile-chat-activity",
    title: "See your year in chat",
    body: "If one of your communities uses the Orbis bot, the Activity tab on your profile shows how many messages you sent there each day on Discord and Twitch. Connect your accounts in Settings to fill it in.",
    action: { label: "Open Connections", href: "/settings?tab=connections" },
  },
  {
    id: "chat-commands",
    title: "Share your profile in chat",
    body: "In communities with the Orbis bot, type !profile in Discord or Twitch chat to share your Orbis profile, or !commands to see everything the bot can do. Connect your accounts in Settings first.",
    action: { label: "Open Connections", href: "/settings?tab=connections" },
  },
  {
    id: "community-leaderboard",
    title: "See who chats the most",
    body: "Communities with EXP on have a Leaderboard tab that ranks everyone by the EXP they earned in its Discord and Twitch chat.",
  },
];
