import { createFileRoute } from "@tanstack/react-router";
import LegalPage from "@/components/legal/LegalPage";

export const Route = createFileRoute("/privacy")({
  head: () => ({ meta: [{ title: "Privacy policy — JobPilot" }] }),
  component: PrivacyPage,
});

const SECTIONS = [
  {
    heading: "What JobPilot keeps",
    points: [
      "Account details: your name, email address and sign-in information.",
      "What you add: profile, work history, education, résumés, documents, jobs, applications, notes, reminders and letters.",
      "What JobPilot makes for you: tailored CVs, letters, match scores and other AI results.",
      "Usage records: how many AI results you generated, and any ratings you give them.",
    ],
  },
  {
    heading: "How it is used",
    points: [
      "To run the features you use, send you the reminders you set, and apply plan limits.",
      "To measure whether JobPilot is working, using totals across all users.",
      "Your data is not sold and is not used for advertising.",
    ],
  },
  {
    heading: "AI",
    points: [
      "When you use an AI feature, the details it needs, such as your profile, résumé text and the job description, are sent to the AI provider through Base44, the platform JobPilot runs on.",
      "When JobPilot searches the web for jobs, it sends the role, place, work style and skills to look for. It does not send your name, contact details or résumé.",
      "AI results can be wrong. Review them before you use them.",
    ],
  },
  {
    heading: "Google accounts",
    points: [
      "Connecting Gmail or Google Calendar is optional, and JobPilot asks for your permission first.",
      "With Gmail connected, JobPilot reads job-related messages from the last 60 days, keeps copies in your account and uses AI to sort them. It sends an application only when you approve it, or within the automatic sending limits you turn on.",
      "With Calendar connected, JobPilot adds and updates events for your deadlines, interviews and follow-ups.",
      "JobPilot's use of information received from Google APIs follows the Google API Services User Data Policy, including its Limited Use requirements.",
      "You can disconnect in JobPilot at any time, or remove access in your Google Account settings.",
    ],
  },
  {
    heading: "Who can see it",
    points: [
      "Other JobPilot users cannot see your records.",
      "Base44 stores the data. The people who run JobPilot can reach the database and should do so only for support, security or legal reasons.",
      "Employers receive only the applications you send them.",
      "The browser extension receives one application at a time, when you choose to use it. It stops offering it after 4 hours, and forgets it when the browser closes.",
    ],
  },
  {
    heading: "Keeping and deleting it",
    points: [
      "Your data is kept until you delete it or your account.",
      "Settings → Account → Delete my account removes your records from the app straight away. An administrator then removes your sign-in, uploaded files and remaining copies.",
      "Payment records may be kept where the law requires it.",
      "Applications already sent to an employer cannot be recalled.",
    ],
  },
  {
    heading: "Your choices",
    points: [
      "You can view and correct your information in JobPilot, and export your applications as a CSV file.",
      "Depending on where you live, you may have further rights over your data, including complaining to a data protection authority.",
    ],
  },
];

function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy policy"
      intro="JobPilot helps you organise your job search and prepare applications. This page explains what information it keeps, why, and how to remove it."
      sections={SECTIONS}
    />
  );
}
