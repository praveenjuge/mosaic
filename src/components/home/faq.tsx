import { GLOBAL_IMAGE_TTL_DAYS, OG_IMAGE_SIZE_LABEL } from "@/lib/constants";
import { ChevronDownIcon } from "vadivam-react";

interface FAQ {
  question: string;
  answer: string;
}

const FAQS: FAQ[] = [
  {
    question: "What is an OG Image?",
    answer:
      "An OG Image, or Open Graph Image, is a preview image that appears when you share a link to your website on social media. It helps your posts stand out with a visual summary of the page.",
  },
  {
    question: "Is Mosaic free?",
    answer:
      "Yes. Mosaic is free, with unlimited websites and the automatic shared OG image cache. Daily screenshot limits keep the shared service fair for everyone.",
  },
  {
    question: "What happens during heavy traffic?",
    answer:
      "Mosaic protects the service with daily generation budgets. If a budget is temporarily exhausted, it serves an existing cached image or a safe fallback instead of breaking your social preview.",
  },
  {
    question: "How often are OG images refreshed?",
    answer: `Images are cached by canonical page URL and refresh automatically after ${GLOBAL_IMAGE_TTL_DAYS} days. To update one sooner, choose Regenerate next to its image on the dashboard, or Regenerate images in a website's menu to refresh every page.`,
  },
  {
    question: "What image format is used?",
    answer: `OG images are JPEG screenshots taken at ${OG_IMAGE_SIZE_LABEL} pixels, the 1.91:1 shape social networks use for link previews.`,
  },
];

/**
 * Native `<details>` elements sharing a `name`, so opening one closes the
 * others. They work before the page's JavaScript loads and ship none of
 * their own.
 */
export default function FAQ() {
  return (
    <div className="divided">
      {FAQS.map((faq) => (
        <details key={faq.question} name="faq">
          <summary>
            {faq.question}
            <ChevronDownIcon size={16} aria-hidden="true" />
          </summary>
          <p className="relaxed">{faq.answer}</p>
        </details>
      ))}
    </div>
  );
}
