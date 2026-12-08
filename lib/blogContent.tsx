// Full body content for each blog post, keyed by slug. Kept separate from
// lib/blogPosts.ts (title/excerpt/date metadata used by the index + sitemap)
// so that file stays a light, synchronous import usable from sitemap.ts
// without pulling in every post's full JSX body.
import type { ReactNode } from "react";
import Link from "next/link";

type Section = { heading: string; body: ReactNode };

export const BLOG_CONTENT: Record<string, { intro: ReactNode; sections: Section[]; cta?: ReactNode }> = {
  "tailor-near-me-doorstep-tailoring-noida-delhi-ncr": {
    intro: (
      <>
        <p>
          Typing &quot;tailor near me&quot; into Google usually gets you a list of local shops with no
          reviews, inconsistent hours, and no way to know if they&apos;ll actually do a good job until
          you&apos;ve already handed over your fabric. If you live in Noida or anywhere else in Delhi
          NCR, there&apos;s now a more reliable alternative: doorstep tailoring, where a verified tailor
          comes to you instead of the other way around.
        </p>
      </>
    ),
    sections: [
      {
        heading: "The problem with searching \"tailor near me\"",
        body: (
          <>
            <p>
              A map search for a nearby tailor tells you distance, not quality. It doesn&apos;t tell you
              whether the tailor specializes in the kind of garment you need, whether they&apos;ll finish
              on time, or whether your measurements will actually be taken correctly. Most local tailor
              shops also don&apos;t have any system for tracking an order once you&apos;ve dropped off
              your fabric - you call, you wait, you hope.
            </p>
            <p>
              None of that is necessarily the tailor&apos;s fault. Most neighborhood tailors are skilled
              craftspeople working alone or with one or two helpers, juggling walk-ins with no way to
              manage order flow. The problem is structural, not personal.
            </p>
          </>
        ),
      },
      {
        heading: "What doorstep tailoring changes",
        body: (
          <>
            <p>
              Instead of searching for a shop and hoping it&apos;s good, you book a service online, and a
              background-verified tailor comes to your address at a time slot you choose. They take your
              measurements in person (or collect your fabric and existing garment for reference), and
              from that point you can track your order&apos;s status - pickup, stitching, quality check,
              delivery - directly from your phone.
            </p>
            <p>
              This matters most for two kinds of orders: anything time-sensitive (a wedding function next
              week) and anything where fit is critical (a fitted blazer or a blouse). Both are exactly the
              situations where a random walk-in tailor is the riskiest choice.
            </p>
          </>
        ),
      },
      {
        heading: "What to actually check before trusting any tailor, online or offline",
        body: (
          <ul className="list-disc space-y-2 pl-5">
            <li>Can you see your order status at every stage, or do you just have to wait and hope?</li>
            <li>Is there a real refund or rework policy if the fit is wrong?</li>
            <li>Does the tailor (or platform) take your measurements in person, not just from a size chart?</li>
            <li>Is pricing shown upfront, before you commit, or only after the work is done?</li>
          </ul>
        ),
      },
    ],
    cta: (
      <>
        If you&apos;re in Noida or Delhi NCR and tired of guessing with local tailor shops,{" "}
        <Link href="/services" className="font-bold text-ink underline underline-offset-2 hover:text-gold-deep">
          book a doorstep tailoring service
        </Link>{" "}
        and see your order tracked from pickup to delivery.
      </>
    ),
  },

  "online-tailoring-service-how-it-works": {
    intro: (
      <p>
        An online tailoring service can sound like a leap of faith - how can a tailor fit a garment to
        your body without ever measuring you in a shop? In practice, the process is simpler (and more
        accurate) than most people expect. Here&apos;s exactly how it works, from booking to delivery.
      </p>
    ),
    sections: [
      {
        heading: "Step 1: You book the service you need",
        body: (
          <p>
            You choose what you need stitched or altered - a shirt, a suit, a blouse, a simple hem - and
            see the starting price before committing to anything. Unlike a walk-in shop, there&apos;s no
            ambiguity about cost until after the work is done.
          </p>
        ),
      },
      {
        heading: "Step 2: A tailor comes to you for pickup and measurements",
        body: (
          <p>
            This is the part people are usually most skeptical about. In a genuine doorstep tailoring
            model, a team member visits your address at a slot you pick, takes your measurements in
            person with a tape measure (not a guess from a photo), and collects your fabric or reference
            garment. This is the single biggest difference from a generic online store that just sells
            pre-made sizes labeled S/M/L.
          </p>
        ),
      },
      {
        heading: "Step 3: Your order is tracked at every stage",
        body: (
          <p>
            Once your measurements and fabric are with the platform, your order moves through stages -
            tailor assignment, cutting, stitching, quality check, dispatch - and you can check exactly
            where it stands at any time instead of calling a shop and asking &quot;is it ready
            yet?&quot;
          </p>
        ),
      },
      {
        heading: "Step 4: Delivery back to your door",
        body: (
          <p>
            The finished garment is delivered back to your address. If something doesn&apos;t fit
            correctly, a real online tailoring service will have a clear process for getting it corrected
            rather than leaving you to start over somewhere else.
          </p>
        ),
      },
      {
        heading: "Is it actually more accurate than a local shop?",
        body: (
          <p>
            Accuracy comes down to who takes the measurement and how carefully, not whether it happens
            online or in a shop. The advantage of a structured online tailoring service is consistency -
            the same measurement process every time, saved to your profile, so your next order doesn&apos;t
            require getting measured again from scratch.
          </p>
        ),
      },
    ],
    cta: (
      <>
        Ready to try it?{" "}
        <Link href="/services" className="font-bold text-ink underline underline-offset-2 hover:text-gold-deep">
          Browse services and book your first pickup slot
        </Link>
        .
      </>
    ),
  },

  "fast-tailoring-services-same-day-urgent-stitching": {
    intro: (
      <p>
        &quot;Fast tailoring&quot; means different things depending on what you actually need. A simple
        hem is a very different job from a fully custom blazer, and understanding that difference is
        what separates a realistic same-day request from one that&apos;s going to end in disappointment
        the morning of an event.
      </p>
    ),
    sections: [
      {
        heading: "What can realistically be done same-day",
        body: (
          <ul className="list-disc space-y-2 pl-5">
            <li>Simple alterations: hemming trousers, taking in a waist, shortening sleeves.</li>
            <li>Minor repairs: a torn seam, a replaced button, a stuck zipper.</li>
            <li>Small fit adjustments on an existing garment that already mostly fits.</li>
          </ul>
        ),
      },
      {
        heading: "What almost never can be",
        body: (
          <ul className="list-disc space-y-2 pl-5">
            <li>Fully custom stitching from raw fabric (a new suit, lehenga or sherwani).</li>
            <li>Heavily embellished or embroidered garments that need careful hand-finishing.</li>
            <li>Anything requiring multiple fittings to get the fit exactly right.</li>
          </ul>
        ),
      },
      {
        heading: "How to actually get fast turnaround without surprises",
        body: (
          <>
            <p>
              The single biggest factor in turnaround time isn&apos;t how &quot;fast&quot; a tailor claims
              to be - it&apos;s how early you book relative to when you need the garment. Booking a
              pickup slot the moment you know you&apos;ll need something altered, rather than three days
              before the event, is what actually determines whether &quot;fast&quot; is possible.
            </p>
            <p>
              A platform that shows you an expected delivery date upfront, before you confirm the booking,
              is more trustworthy than one that just promises &quot;quick service&quot; with no specifics -
              you can plan around a date, not around a vague promise.
            </p>
          </>
        ),
      },
    ],
    cta: (
      <>
        Need something altered before an upcoming event?{" "}
        <Link href="/services" className="font-bold text-ink underline underline-offset-2 hover:text-gold-deep">
          See expected delivery dates before you book
        </Link>
        .
      </>
    ),
  },

  "clothing-alterations-guide-what-can-be-altered": {
    intro: (
      <p>
        Most clothing problems don&apos;t actually require buying a new garment - they require the right
        alteration. Here&apos;s a practical rundown of the most common alterations, what each one
        involves, and realistic expectations for what they can and can&apos;t fix.
      </p>
    ),
    sections: [
      {
        heading: "Length alterations: hemming and sleeve shortening",
        body: (
          <p>
            The most common and most reliable alteration. Trousers, skirts, dresses and sleeves can
            almost always be shortened cleanly. Lengthening is possible only if there&apos;s spare fabric
            folded inside the original hem - once that fabric is cut away, there&apos;s nothing left to
            let out.
          </p>
        ),
      },
      {
        heading: "Taking in or letting out the waist and sides",
        body: (
          <p>
            Taking a garment in (making it smaller) is usually straightforward as long as there&apos;s
            enough seam allowance. Letting it out (making it bigger) depends entirely on how much extra
            fabric was left in the seam when it was originally made - this is worth checking before
            assuming any garment can be let out indefinitely.
          </p>
        ),
      },
      {
        heading: "Shoulder and structural alterations",
        body: (
          <p>
            Shoulder width, armhole size and overall structure are the hardest and most expensive
            alterations, because they often require partially deconstructing the garment. For a jacket or
            blazer, this is usually only worth doing if the rest of the fit is otherwise excellent.
          </p>
        ),
      },
      {
        heading: "Repairs: zippers, buttons, torn seams",
        body: (
          <p>
            These are quick, inexpensive fixes that extend the life of a garment significantly - often
            cheaper than most people assume, and usually completed same-day.
          </p>
        ),
      },
    ],
    cta: (
      <>
        Not sure if your garment can be altered?{" "}
        <Link href="/contact" className="font-bold text-ink underline underline-offset-2 hover:text-gold-deep">
          Ask us before you book
        </Link>{" "}
        or{" "}
        <Link href="/services" className="font-bold text-ink underline underline-offset-2 hover:text-gold-deep">
          browse alteration services
        </Link>
        .
      </>
    ),
  },

  "wedding-ethnic-wear-stitching-guide": {
    intro: (
      <p>
        Wedding and ethnic wear - lehengas, sherwanis, blouses, sarees with pre-stitched falls - demand a
        different level of precision than everyday clothing. Heavier fabric, embellishment, and the fact
        that there&apos;s no &quot;redo it next week&quot; option on the day itself all raise the stakes.
        Here&apos;s how to plan it properly.
      </p>
    ),
    sections: [
      {
        heading: "Start earlier than feels necessary",
        body: (
          <p>
            Wedding-wear stitching regularly needs more than one round of fitting, especially for a
            heavily embellished or structured garment like a lehenga blouse or sherwani. Starting a month
            out, not a week out, leaves room for an adjustment if the first fitting isn&apos;t perfect -
            without that buffer, there&apos;s no time left to fix anything.
          </p>
        ),
      },
      {
        heading: "Measurements matter more here, not less",
        body: (
          <p>
            A blouse or sherwani is far less forgiving of a measurement error than a casual shirt, because
            the embellishment and structure make later alteration harder and more expensive. In-person
            measurement, taken carefully, is worth insisting on for any wedding-wear order.
          </p>
        ),
      },
      {
        heading: "Factor in fabric and embellishment lead time separately",
        body: (
          <p>
            If your fabric is heavily embroidered or has delicate work, stitching time is only part of
            the timeline - ask specifically how long the finishing and embellishment work will take, not
            just the base stitching.
          </p>
        ),
      },
      {
        heading: "Have a backup plan for the final week",
        body: (
          <p>
            Even with good planning, build in at least a few days of buffer before the event for any
            last-minute adjustment. A platform that lets you track your order status directly, rather
            than needing to call and ask, makes it much easier to catch a delay early enough to act on it.
          </p>
        ),
      },
    ],
    cta: (
      <>
        Planning wedding-wear stitching?{" "}
        <Link href="/services" className="font-bold text-ink underline underline-offset-2 hover:text-gold-deep">
          Book early and track every stage of your order
        </Link>
        .
      </>
    ),
  },

  "how-to-take-body-measurements-at-home-for-stitching": {
    intro: (
      <p>
        Whether you&apos;re booking a tailor online or just want to understand your own sizing better,
        taking accurate body measurements at home is simple with nothing more than a flexible measuring
        tape. Here&apos;s how to do each measurement correctly.
      </p>
    ),
    sections: [
      {
        heading: "What you need",
        body: (
          <p>
            A flexible (cloth or vinyl) measuring tape, a well-fitted base layer of clothing, and ideally
            someone to help - measuring your own shoulders or back accurately alone is difficult.
          </p>
        ),
      },
      {
        heading: "Chest / bust",
        body: (
          <p>
            Wrap the tape around the fullest part of your chest, keeping it parallel to the floor and
            snug but not tight. Breathe normally while measuring - don&apos;t inhale deeply or hold your
            breath.
          </p>
        ),
      },
      {
        heading: "Waist",
        body: (
          <p>
            Measure around your natural waistline - roughly at the narrowest point, usually just above
            the belly button - keeping the tape level all the way around.
          </p>
        ),
      },
      {
        heading: "Shoulder width",
        body: (
          <p>
            Measure straight across the back from the edge of one shoulder bone to the other. This one is
            genuinely hard to do accurately on yourself - it&apos;s worth having someone else take this
            measurement for you.
          </p>
        ),
      },
      {
        heading: "Sleeve length",
        body: (
          <p>
            With your arm slightly bent, measure from the shoulder edge down to where you want the sleeve
            to end - typically the wrist bone for a full-length sleeve.
          </p>
        ),
      },
      {
        heading: "Garment length",
        body: (
          <p>
            For a shirt or kurta, measure from the base of the neck (back) straight down to where you
            want the hem to fall.
          </p>
        ),
      },
      {
        heading: "A note on accuracy",
        body: (
          <p>
            Self-measurement is a useful reference, but it&apos;s not a substitute for an in-person
            measurement when precision really matters - for a fitted blazer, a blouse, or anything
            structured. That&apos;s exactly the gap doorstep tailoring is built to close: a trained person
            takes the measurement in person, at your home, instead of you estimating it yourself.
          </p>
        ),
      },
    ],
    cta: (
      <>
        Want it measured properly, in person, at your door?{" "}
        <Link href="/services" className="font-bold text-ink underline underline-offset-2 hover:text-gold-deep">
          Book a doorstep tailoring service
        </Link>
        .
      </>
    ),
  },

  "trouser-jeans-alteration-zip-replacement-near-me": {
    intro: (
      <p>
        A stuck or broken zip, a waist that&apos;s gone a size too tight or too loose, hems that have
        frayed out - none of these are a reason to replace a perfectly good pair of trousers or jeans.
        Here&apos;s what each of these fixes actually involves, and what to expect for turnaround.
      </p>
    ),
    sections: [
      {
        heading: "Zip replacement",
        body: (
          <p>
            A broken zip is one of the most common reasons trousers and jeans get retired early, even
            though it&apos;s one of the simplest repairs to make. The old zip is unpicked and a new one
            is stitched in matching the original seam line - on most trousers and jeans this is a
            same-day job, not something that needs the garment held for days.
          </p>
        ),
      },
      {
        heading: "Waist taken in or let out",
        body: (
          <p>
            If the waistband itself needs resizing (not just a belt doing the work), this usually means
            adjusting the side seams or the waistband itself. Jeans with structured waistbands and
            visible topstitching take a bit more care to get a clean, original-looking finish than plain
            trousers, but both are routine alterations.
          </p>
        ),
      },
      {
        heading: "Length: hemming jeans and trousers",
        body: (
          <p>
            Jeans get a specific hemming option many people don&apos;t know exists: a &quot;original
            hem&quot; finish that preserves the factory-faded hem edge and stitching, rather than a
            plain new hem that looks visibly different from the rest of the jean. Worth asking for
            specifically if you want the alteration to be invisible.
          </p>
        ),
      },
      {
        heading: "Tapering and fit adjustments",
        body: (
          <p>
            Trousers or jeans that fit at the waist but are too loose through the leg can be tapered
            (taken in along the inner and outer leg seam) rather than replaced entirely - a common
            alteration for anyone who buys trousers true to waist size but finds the leg cut too wide.
          </p>
        ),
      },
    ],
    cta: (
      <>
        Zip stuck, waist off, or hem gone? {" "}
        <Link href="/services" className="font-bold text-ink underline underline-offset-2 hover:text-gold-deep">
          Book a trouser or jeans alteration
        </Link>{" "}
        and get it picked up from your door.
      </>
    ),
  },
};
