import type { Entry } from "./schema";

/** A saved result, so the app can be explored without a key or a connection. */
export const EXAMPLE: Pick<Entry, "brief" | "pack"> = {
  brief: {
    format: "film",
    topic: "A night-shift projectionist finds a reel showing tomorrow's audience",
    moods: ["Eerie", "Tender"],
    language: "English",
    details: "9 minutes. Made with AI-generated visuals and an original score.",
  },
  pack: {
    coverText: "Tomorrow's audience",
    titles: [
      { text: "The Last Reel | AI Short Film About a Haunted Cinema", angle: "Searchable" },
      { text: "He Found a Film of People Who Hadn't Arrived Yet", angle: "Curiosity" },
      { text: "Row F, Seat 9: A Short Film", angle: "Mysterious" },
      { text: "What Would You Do If You Saw Tomorrow's Crowd?", angle: "Question" },
      { text: "A Quiet Ghost Story for Anyone Who Misses Old Cinemas", angle: "Emotional" },
    ],
    description: `Every night he runs the last film to an empty room. Tonight, the reel shows tomorrow's audience, and one seat is his.

The Last Reel is a 9-minute short film about routine, loneliness and the strange comfort of being expected somewhere. It was made with AI-generated visuals and an original score.

Written and directed by [Director]
Music by [Composer]

Watch more of our films: [Channel link]`,
    hashtags: ["ShortFilm", "AIFilm", "GhostStory", "IndieFilm", "Cinema", "Projectionist", "AIShortFilm", "SlowHorror"],
  },
};
