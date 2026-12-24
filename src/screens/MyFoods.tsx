import { FoodList } from "../components/FoodList.tsx";
import { ScreenHeader } from "../components/ScreenHeader.tsx";
import { userFoodRef } from "../foods/catalog.ts";
import { openScreen, path } from "../router.ts";
import type { UserFood } from "../types.ts";

export function MyFoods({ userFoods }: { userFoods: UserFood[] | undefined }) {
  return (
    <>
      <ScreenHeader title="Foods you added" back={path("/settings")} />
      <main>
        {userFoods?.length === 0 && (
          <p className="empty">None yet. When a food isn't in the list, choose “Add manually” while adding food.</p>
        )}
        {userFoods && userFoods.length > 0 && (
          <FoodList
            title="Tap a food to edit it"
            foods={userFoods.map((food) => ({ ...food, ref: userFoodRef(food.id) }))}
            onChoose={(food) => openScreen(path("/food", { id: food.ref.slice(userFoodRef("").length) }))}
          />
        )}
      </main>
    </>
  );
}
