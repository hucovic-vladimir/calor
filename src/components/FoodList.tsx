import { formatKcal } from "../numbers.ts";
import type { Food } from "../types.ts";
import { Photo } from "./Photo.tsx";

/** Foods with their calories per 100 g or ml. */
export function FoodList({ title, foods, onChoose }: { title: string; foods: Food[]; onChoose: (food: Food) => void }) {
  return (
    <section>
      <div className="list-heading">
        <h2>{title}</h2>
        <span className="muted">per 100 g or ml</span>
      </div>
      <ul className="food-list" aria-label={title}>
        {foods.map((food) => (
          <li key={food.ref}>
            <button type="button" className="food-row" onClick={() => onChoose(food)}>
              <Photo photo={food.photo} size="small" />
              <span className="food-text">
                <span className="food-name" lang="cs">
                  {food.name}
                </span>
                {food.brand && (
                  <span className="muted" lang="cs">
                    {food.brand}
                  </span>
                )}
              </span>
              <span className="food-kcal">
                <strong>{formatKcal(food.per100.kcal)}</strong> kcal
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
