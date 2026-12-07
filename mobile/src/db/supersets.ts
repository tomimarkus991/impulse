import { sql } from "drizzle-orm";
import { db } from "../../app/_layout";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/**
 * A superset needs two exercises: a letter that only one routine row (or one workout exercise)
 * still holds is cleared. Run in the same transaction after anything that removes rows; migration
 * 0045 ran the same statements once over the rows already saved.
 */
export const endLoneSupersets = (tx: Tx) => {
  tx.run(sql`UPDATE template_item SET supersetGroup = NULL
    WHERE supersetGroup IS NOT NULL AND (SELECT COUNT(*) FROM template_item t
      WHERE t.presetId = template_item.presetId AND t.supersetGroup = template_item.supersetGroup) = 1`);
  tx.run(sql`UPDATE workout_exercise SET supersetGroup = NULL
    WHERE supersetGroup IS NOT NULL AND (SELECT COUNT(*) FROM workout_exercise w
      WHERE w.workoutId = workout_exercise.workoutId AND w.supersetGroup = workout_exercise.supersetGroup) = 1`);
};
