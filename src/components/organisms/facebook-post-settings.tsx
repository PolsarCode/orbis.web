"use client";

import {
  getFacebookPosts,
  postFacebookPostNow,
  updateFacebookPost,
  type FacebookPostKind,
  type FacebookPostsStatus,
} from "@/lib/api";
import { FacebookAutoPost } from "./facebook-auto-post";

type PostCopy = {
  label: string;
  description: string;
  confirmTitle: string;
  confirmDescription: string;
  postedMessage: string;
};

const copy: Record<FacebookPostKind, PostCopy> = {
  cover: {
    label: "Change the Page cover every Monday",
    description:
      "Fills the cover with tilted rows of the games on the new weekly chart. The cover changes quietly, without a post or a notification.",
    confirmTitle: "Change the Page cover now?",
    confirmDescription:
      "Sets this week’s trending games as the Facebook Page cover.",
    postedMessage: "Changed the Facebook Page cover.",
  },
  spotlight: {
    label: "Spotlight on Tuesdays",
    description:
      "One game from this week’s chart with its synopsis.",
    confirmTitle: "Post a spotlight to Facebook now?",
    confirmDescription: "Posts one game from this week’s chart to the Orbis Facebook Page.",
    postedMessage: "Posted the spotlight to Facebook.",
  },
  debate: {
    label: "Join the debate on Wednesdays",
    description: "This week’s chart, once its discussion has at least 3 comments.",
    confirmTitle: "Post the debate to Facebook now?",
    confirmDescription:
      "Posts this week’s chart, if its discussion has at least 3 comments.",
    postedMessage: "Posted the debate to Facebook.",
  },
  "most-added": {
    label: "Most added on Thursdays",
    description:
      "The 5 games members added most in the last 7 days.",
    confirmTitle: "Post the most added games to Facebook now?",
    confirmDescription: "Posts the 5 games members added most in the last 7 days.",
    postedMessage: "Posted the most added games to Facebook.",
  },
  hashtags: {
    label: "Trending hashtags on Fridays",
    description: "The top hashtags in public posts from the last 7 days.",
    confirmTitle: "Post the trending hashtags to Facebook now?",
    confirmDescription: "Posts the top hashtags in public posts from the last 7 days.",
    postedMessage: "Posted the trending hashtags to Facebook.",
  },
  community: {
    label: "Community of the week on Saturdays",
    description:
      "The public community that gained the most members in the last 7 days. The same community isn’t picked again within 8 weeks.",
    confirmTitle: "Post the community of the week to Facebook now?",
    confirmDescription:
      "Posts the public community that gained the most members in the last 7 days.",
    postedMessage: "Posted the community of the week to Facebook.",
  },
  tip: {
    label: "Tip of the week on Sundays",
    description: "The next Orbis tip, in order.",
    confirmTitle: "Post the tip of the week to Facebook now?",
    confirmDescription: "Posts the next Orbis tip to the Orbis Facebook Page.",
    postedMessage: "Posted the tip of the week to Facebook.",
  },
  season: {
    label: "Season lineup",
    description:
      "This season’s games, on the third day of each season.",
    confirmTitle: "Post this season’s lineup to Facebook now?",
    confirmDescription: "Posts this season’s games lineup.",
    postedMessage: "Posted this season’s lineup to Facebook.",
  },
  coming: {
    label: "Coming next season",
    description: "Next season’s games, about two weeks before it starts.",
    confirmTitle: "Post next season’s lineup to Facebook now?",
    confirmDescription: "Posts next season’s games.",
    postedMessage: "Posted next season’s lineup to Facebook.",
  },
};

export function FacebookPostSetting({
  kind,
  status,
  onChange,
}: {
  kind: FacebookPostKind;
  status: FacebookPostsStatus;
  onChange: (status: FacebookPostsStatus) => void;
}) {
  const post = status.posts.find((item) => item.kind === kind);
  const lastPost = post?.lastPost ?? null;
  const { label, description, confirmTitle, confirmDescription, postedMessage } = copy[kind];

  return (
    <FacebookAutoPost
      switches={[
        {
          key: kind,
          label,
          description,
          enabled: post?.enabled ?? false,
          update: (token: string, enabled: boolean) => updateFacebookPost(token, kind, enabled),
        },
      ]}
      lastPost={kind === "cover" && lastPost ? { ...lastPost, postId: null } : lastPost}
      noPost={kind === "cover" ? "The cover hasn’t been changed yet." : "No post yet."}
      confirmTitle={confirmTitle}
      confirmDescription={confirmDescription}
      postedMessage={postedMessage}
      post={(token) => postFacebookPostNow(token, kind)}
      load={getFacebookPosts}
      onChange={onChange}
    />
  );
}
