import { createFileRoute } from "@tanstack/react-router";
import LegalPage from "@/components/legal/LegalPage";

export const Route = createFileRoute("/terms")({
  head: () => ({ meta: [{ title: "Terms of use — JobPilot" }] }),
  component: TermsPage,
});

const SECTIONS = [
  {
    heading: "What JobPilot does",
    points: [
      "JobPilot helps you find and track jobs and prepare applications. It is not an employer or a recruitment agency.",
      "It does not guarantee interviews, offers, visas or any other result.",
      "Job information comes from you or from other sources and may be wrong or out of date. Check it with the employer.",
    ],
  },
  {
    heading: "Your responsibility",
    points: [
      "Give true information about yourself and keep your sign-in details safe.",
      "Read and correct everything the AI writes before you use it. You are responsible for the applications sent in your name, including those sent automatically if you turn that on.",
      "Follow the rules of the websites and employers you apply to.",
    ],
  },
  {
    heading: "Not allowed",
    points: [
      "Applying as someone else, or using false qualifications.",
      "Sending spam, or trying to get around plan limits or security.",
      "Uploading material you have no right to use.",
    ],
  },
  {
    heading: "Plans",
    points: [
      "The Free plan has monthly limits, shown on the Subscription page. Prices and limits may change, and paid terms are shown before you pay.",
      "The JobPilot tutorial is a separate product and does not include this service unless it says so.",
    ],
  },
  {
    heading: "Your content and leaving",
    points: [
      "What you add stays yours. You allow JobPilot to store and process it to provide the service.",
      "You can delete your account in Settings at any time. Accounts that break these terms may be suspended.",
      "Features may change or stop, especially during the pilot.",
    ],
  },
];

function TermsPage() {
  return (
    <LegalPage
      title="Terms of use"
      intro="These terms apply when you use JobPilot. If you do not agree with them, please do not use it."
      sections={SECTIONS}
    />
  );
}
