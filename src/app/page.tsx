import styles from "./page.module.css";
import { generateDailyPredictions } from "@/lib/predictionEngine";

export default async function Home() {
  const predictionSets = await generateDailyPredictions(30, 5);
  const totalPredictions = predictionSets.reduce((sum, day) => sum + day.predictions.length, 0);
  const averageConfidence =
    predictionSets.length > 0
      ? Math.round(
          predictionSets.reduce((sum, day) => sum + day.averageConfidence, 0) / predictionSets.length,
        )
      : 0;

  return (
    <main className={styles.main}>
      <section className={styles.hero}>
        <div>
          <p className={styles.badge}>Autonomous Football Model</p>
          <h1>30-Day High Confidence Football Predictions</h1>
          <p className={styles.subtitle}>
            Daily data-driven picks across Europe&apos;s top competitions. Markets tailored for SportyBet
            with disciplined risk management and strict selection criteria.
          </p>
          <div className={styles.statsRow}>
            <div className={styles.statCard}>
              <span className={styles.statValue}>{predictionSets.length}</span>
              <span className={styles.statLabel}>Consecutive Days Covered</span>
            </div>
            <div className={styles.statCard}>
              <span className={styles.statValue}>{totalPredictions}</span>
              <span className={styles.statLabel}>Total Picks Published</span>
            </div>
            <div className={styles.statCard}>
              <span className={styles.statValue}>{averageConfidence}%</span>
              <span className={styles.statLabel}>Average Confidence</span>
            </div>
          </div>
        </div>
      </section>

      {predictionSets.map((day) => (
        <section key={day.matchDate} className={styles.daySection}>
          <header className={styles.dayHeader}>
            <div>
              <h2>
                DAY {day.dayIndex} – {day.formattedDate}
              </h2>
              <p className={styles.dayMeta}>Average confidence: {day.averageConfidence}%</p>
            </div>
            <p className={styles.dayNote}>
              Markets: Double Chance · Goal Lines · Team Under 2.5 goals (SportyBet compliant)
            </p>
          </header>

          <ol className={styles.predictionList}>
            {day.predictions.map((prediction, index) => (
              <li key={prediction.id} className={styles.predictionItem}>
                <article className={styles.predictionCard}>
                  <header className={styles.cardHeader}>
                    <div>
                      <p className={styles.matchLabel}>
                        {index + 1}. Match: {prediction.match}
                      </p>
                      <p className={styles.leagueLabel}>League: {prediction.league}</p>
                    </div>
                    <div className={styles.confidenceBlock}>
                      <span className={styles.confidenceValue}>{prediction.confidence}%</span>
                      <span className={styles.confidenceLabel}>Confidence</span>
                      {prediction.kickoffTime ? (
                        <span className={styles.kickoff}>Kick-off: {prediction.kickoffTime}</span>
                      ) : null}
                    </div>
                  </header>

                  <div className={styles.predictionBody}>
                    <p className={styles.predictionLine}>Prediction: {prediction.predictionLabel}</p>
                    <p className={styles.predictionLine}>SportyBet Market: {prediction.sportyBetMarket}</p>
                    <div className={styles.reasonBlock}>
                      <p className={styles.reasonTitle}>Reason:</p>
                      <ul className={styles.reasonList}>
                        <li>{prediction.reasons.h2h}</li>
                        <li>{prediction.reasons.recentForm}</li>
                        <li>{prediction.reasons.homeAway}</li>
                        <li>{prediction.reasons.goalTrends}</li>
                      </ul>
                    </div>
                    {prediction.rawConfidenceFactors.length > 0 ? (
                      <div className={styles.factorsBlock}>
                        <p className={styles.factorsTitle}>Key confidence drivers</p>
                        <ul className={styles.factorsList}>
                          {prediction.rawConfidenceFactors.map((factor, factorIndex) => (
                            <li key={factorIndex}>{factor}</li>
                          ))}
                        </ul>
                      </div>
                    ) : null}
                  </div>
                </article>
              </li>
            ))}
          </ol>
        </section>
      ))}
    </main>
  );
}
