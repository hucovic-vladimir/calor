import { ExternalLink } from "./ExternalLink.tsx";

const doi = (id: string): string => `https://doi.org/${id}`;

/** What the plan is based on. The same studies are named in `src/workouts/`, next to the numbers. */
export function WorkoutSources() {
  return (
    <details>
      <summary>How this plan is made</summary>
      <div className="plan-result">
        <p>The app makes it with fixed rules, so the same answers always give the same plan. From studies:</p>
        <ul className="contents">
          <li>
            Muscles grow more with more weekly sets, up to a point, and 10 or more per muscle is{" "}
            <ExternalLink href={doi("10.1249/mss.0000000000003897")}>the advice</ExternalLink>. Counting a set as half for muscles that
            only help <ExternalLink href={doi("10.1007/s40279-025-02344-w")}>fits the results best</ExternalLink>.
          </li>
          <li>
            When time is short, <ExternalLink href={doi("10.1007/s40279-021-01490-1")}>4 weekly sets</ExternalLink> still work well.
          </li>
          <li>
            More than about <ExternalLink href={doi("10.1007/s40279-026-02590-6")}>11 sets for a muscle in one workout</ExternalLink>{" "}
            adds little.
          </li>
          <li>
            <ExternalLink href={doi("10.3390/sports9020032")}>Light and heavy weights</ExternalLink> build muscle about equally if the
            sets are hard. For strength, heavy ones are better.
          </li>
          <li>
            Stop when you could do 1 to 3 more.{" "}
            <ExternalLink href={doi("10.1007/s40279-024-02069-2")}>Going closer to your limit</ExternalLink> may build a bit more muscle,
            but not strength.
          </li>
          <li>
            Resting <ExternalLink href={doi("10.3389/fspor.2024.1429789")}>longer than 90 seconds</ExternalLink> doesn't build more
            muscle. Heavy lifts get 3 minutes.
          </li>
          <li>
            <ExternalLink href={doi("10.1519/jsc.0000000000004774")}>Full body or split days</ExternalLink>, and{" "}
            <ExternalLink href={doi("10.1186/s13102-023-00713-4")}>machines or free weights</ExternalLink>, give the same results.{" "}
            <ExternalLink href={doi("10.1177/2050312119831116")}>Bands</ExternalLink> come close.
          </li>
          <li>
            <ExternalLink href={doi("10.1007/s40279-025-02176-8")}>Switching between two exercises</ExternalLink> saves time at the same
            result.
          </li>
          <li>
            Going up in <ExternalLink href={doi("10.7717/peerj.14142")}>reps or in weight</ExternalLink> works about equally well, so the
            app uses both.
          </li>
          <li>
            Cardio <ExternalLink href={doi("10.1007/s40279-021-01587-7")}>doesn't hold back</ExternalLink> muscle or strength, but{" "}
            <ExternalLink href={doi("10.1007/s40279-021-01615-6")}>right before weights</ExternalLink> it can tire you.
          </li>
          <li>
            For health, the WHO advises{" "}
            <ExternalLink href={doi("10.1136/bjsports-2020-102955")}>150 to 300 minutes a week</ExternalLink> at a moderate pace, or half
            of that at a hard one. From about 150, it also{" "}
            <ExternalLink href={doi("10.1001/jamanetworkopen.2024.52185")}>takes off clearly more weight</ExternalLink>.
          </li>
          <li>
            Hard intervals such as <ExternalLink href={doi("10.1249/mss.0b013e3180304570")}>4 × 4 minutes</ExternalLink> improve fitness
            more than the same work at an easy pace, and{" "}
            <ExternalLink href={doi("10.1007/s40279-025-02261-y")}>zone 2 isn't the best for everyone</ExternalLink>.
          </li>
          <li>
            Your highest heart rate is estimated as <ExternalLink href={doi("10.1016/s0735-1097(00)01054-8")}>208 − 0.7 × age</ExternalLink>
            , and the zones are{" "}
            <ExternalLink href="https://www8.garmin.com/manuals/webhelp/forerunner935/EN-US/GUID-A8716C0B-B267-4C42-B45F-B9C7928BCA19.html">
              shares of it
            </ExternalLink>
            .
          </li>
        </ul>
        <p>
          No study gives an exact plan for one person. The number of sets and the cardio for each goal, the order of exercises and the
          minutes are our own choice within these results.
        </p>
      </div>
    </details>
  );
}
