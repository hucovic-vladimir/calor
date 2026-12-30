import type { TypicalFood } from "./typical.ts";

const FLAVOURED =
  /cokol|vanil|jahod|boruv|malin|ovoc|kakao|banan|protein|kokos|soj|ovesn|mandl|ryz|kondenz|susen|kozi|ovci|orech|bylin|cesnek|pazit|paprik|sunk|salam|uzen|kava|latte|\bmed|visn|broskv|merun|karamel|strac|oris|light|vegan|rostlin|napoj|drink|dezert|tycink|knedl|omack|zmrz|krem\b|prichut|chilli|jalap|pepr|likt|liker|oliv|rajc|tzatz|pikant|quiche|gril/;
const NOT_PLAIN_CHEESE = new RegExp(`${FLAVOURED.source}|veg|nahrad|strouh.*mix|baget|sendv|toast|pizza|kure|kurec|burger|krekr|chips|pesto|snack|sausage|fuet|smoked|popcorn|porter|onion|product|pomaz|olej|topping`);
const NOT_CREAM = new RegExp(`${FLAVOURED.source}|jogurt|kysan|syr|smetanito|hermel|chips|lipno`);
const NOT_PLAIN_BREAD =
  /lavas|protein|bezlep|gluten|dynov|slunec|semin|semien|cesnek|syr|sunk|plnen|kruton|strouh|low carb|keto|susen|krehk|chlebic|salam|cokol|polevk|pomaz|smes|zmes|mouk|muk|banan|orech|bbq|oliv|raj|arab|pita|ryz|fit|med|lnen|spald|vicezr|viaczr|cereal|bylin|zemiak|brambor|slanin|cibul/;
const READY_MEAL = /gulas|svick|omack|vepr|hovez|kurec|spen|zel|smes|prask|plnen|uzen|spek|pyre|kase/;

/**
 * Plain foods that the US data has no good match for, such as Czech cheese and bread.
 * Search shows them in this order. Ids are used in saved log entries, so never change or reuse one.
 * In other names, the main noun comes first. See `aliases` in `staples.ts`.
 *
 * Weights of pieces and packages are the usual ones on Czech labels. Those of spoons are from the US data.
 */
export const TYPICAL_FOODS: TypicalFood[] = [
  // Milk and cream
  { id: "mleko-polotucne", name: "Mléko polotučné 1,5 %", aliases: ["milk semi skimmed 1.5%", "milk low fat"], unit: "ml", match: /\bmleko\b|\bmilk\b/, not: FLAVOURED, fat: [1.4, 2], carbs: [4, 5.5] },
  { id: "mleko-plnotucne", name: "Mléko plnotučné 3,5 %", aliases: ["milk whole full fat 3.5%"], unit: "ml", match: /\bmleko\b|\bmilk\b/, not: FLAVOURED, fat: [3.3, 3.9], carbs: [4, 5.5] },
  { id: "kefir", name: "Kefír nízkotučný", aliases: ["kefírové mléko", "kefir low fat"], match: /kefir/, not: FLAVOURED, fat: [0.5, 1.6] },
  { id: "podmasli", name: "Podmáslí", aliases: ["buttermilk"], unit: "ml", match: /podmasli/, not: FLAVOURED },
  { id: "smetana-na-vareni", name: "Smetana na vaření 12 %", aliases: ["cream cooking 12%", "cream light"], match: /smetan/, not: NOT_CREAM, fat: [11, 13], carbs: [2, 6] },
  { id: "smetana-ke-slehani", name: "Smetana ke šlehání 33 %", aliases: ["šlehačka", "cream whipping 33%", "cream heavy"], match: /smetan|slehack/, not: NOT_CREAM, fat: [32, 34] },
  { id: "smetana-ke-slehani-30", name: "Smetana ke šlehání 30 %", aliases: ["šlehačka", "cream whipping 30%"], match: /smetan|slehack/, not: NOT_CREAM, fat: [29.5, 31.5], few: true },
  { id: "smetana-zakysana", name: "Smetana zakysaná", aliases: ["zakysaná smetana", "kysaná smetana", "cream sour"], match: /(za)?kysana smetan|smetana (za)?kysan/, not: FLAVOURED, fat: [14, 17] },
  { id: "maslo", name: "Máslo", aliases: ["butter"], match: /^(\w+ )?(maslo|butter)\b/, not: /arasid|peanut|kakao|cesn|bylin|orech|mandl|ghi|prepust|light|slan/, fat: [80, 85], portions: [{ name: "Lžička", amount: 5 }] },
  // Yogurt and tvaroh
  { id: "jogurt-bily", name: "Jogurt bílý", aliases: ["yogurt plain", "yoghurt plain natural"], match: /bily jogurt|jogurt bily|selsky jogurt|jogurt natur/, not: new RegExp(`${FLAVOURED.source}|reck|smetan`), fat: [2.8, 4.2], portions: [{ name: "Kelímek", amount: 150 }] },
  { id: "jogurt-recky-0", name: "Jogurt řecký 0 %", aliases: ["řecký jogurt", "yogurt greek 0%", "yoghurt greek 0%"], match: /reck\w* .*jogurt|jogurt .*reck|greek/, not: FLAVOURED, fat: [0, 0.6], carbs: [2, 5], few: true },
  { id: "jogurt-recky", name: "Jogurt řecký 5 %", aliases: ["řecký jogurt", "yogurt greek 5%", "yoghurt greek 5%"], match: /reck\w* .*jogurt|jogurt .*reck|greek/, not: FLAVOURED, fat: [4, 6], carbs: [2, 5] },
  { id: "skyr", name: "Skyr bílý", aliases: ["skyr natural plain"], match: /skyr/, not: FLAVOURED, fat: [0, 0.6], carbs: [2.5, 5] },
  { id: "tvaroh-odtucneny", name: "Tvaroh odtučněný", aliases: ["tvaroh nízkotučný měkký", "quark low fat", "curd cheese low fat"], match: /tvaroh/, not: new RegExp(`${FLAVOURED.source}|tvrd|strouh|jogurt`), fat: [0, 1], carbs: [2, 6], portions: [{ kind: "package", amount: 250 }] },
  { id: "tvaroh-polotucny", name: "Tvaroh polotučný", aliases: ["quark medium fat", "curd cheese medium fat"], match: /tvaroh/, not: new RegExp(`${FLAVOURED.source}|jogurt`), fat: [2.5, 6], carbs: [2, 6], portions: [{ kind: "package", amount: 250 }] },
  { id: "tvaroh-tucny", name: "Tvaroh tučný", aliases: ["tvaroh se smetanou", "quark full fat", "curd cheese full fat"], match: /tvaroh/, not: new RegExp(`${FLAVOURED.source}|jogurt|syr`), fat: [6, 13], carbs: [2, 6], portions: [{ kind: "package", amount: 250 }] },
  // Cheese
  { id: "eidam-30", name: "Eidam 30 %", aliases: ["sýr eidam 30 %", "edam 30%", "cheese edam 30%"], match: /eidam|edam/, not: NOT_PLAIN_CHEESE, fat: [14, 18], portions: [{ name: "Plátek", amount: 20 }] },
  { id: "eidam-45", name: "Eidam 45 %", aliases: ["sýr eidam 45 %", "edam 45%", "cheese edam 45%"], match: /eidam|edam/, not: NOT_PLAIN_CHEESE, fat: [24, 29], portions: [{ name: "Plátek", amount: 20 }] },
  { id: "gouda", name: "Gouda", aliases: ["sýr gouda", "cheese gouda"], match: /gouda/, not: NOT_PLAIN_CHEESE, fat: [24, 36], portions: [{ name: "Plátek", amount: 20 }] },
  { id: "ementaler", name: "Ementál", aliases: ["sýr ementál", "emmental", "emmentaler", "cheese emmental swiss"], match: /emm?ental/, not: NOT_PLAIN_CHEESE, fat: [24, 36] },
  { id: "cheddar", name: "Čedar", aliases: ["sýr čedar", "cheddar", "cheese cheddar"], match: /cheddar|\bcedar/, not: NOT_PLAIN_CHEESE, fat: [28, 38] },
  { id: "mozzarella", name: "Mozzarella", aliases: ["sýr mozzarella", "mozarela", "cheese mozzarella"], match: /mozzarel/, not: new RegExp(`${NOT_PLAIN_CHEESE.source}|strouh|cihla|platk`), fat: [14, 20], portions: [{ kind: "piece", amount: 125 }] },
  { id: "hermelin", name: "Hermelín", aliases: ["sýr hermelín", "camembert", "cheese camembert"], match: /hermelin|camembert/, not: NOT_PLAIN_CHEESE, fat: [20, 30], portions: [{ kind: "piece", amount: 120 }] },
  { id: "niva", name: "Niva", aliases: ["sýr niva s modrou plísní", "blue cheese", "cheese blue"], match: /\bniva\b/, not: NOT_PLAIN_CHEESE, fat: [20, 36] },
  { id: "parmazan", name: "Parmazán", aliases: ["sýr parmazán", "parmezán", "parmigiano", "grana padano", "parmesan", "cheese parmesan"], match: /parmez|parmaz|parmig|grana pad/, not: NOT_PLAIN_CHEESE, fat: [24, 36] },
  { id: "balkansky-syr", name: "Balkánský sýr", aliases: ["sýr balkánský", "feta", "cheese feta"], match: /balkansk|\bfeta\b/, not: NOT_PLAIN_CHEESE, fat: [15, 28] },
  { id: "cerstvy-syr", name: "Čerstvý smetanový sýr", aliases: ["sýr čerstvý smetanový", "cheese cream", "lučina", "philadelphia"], match: /lucina|cerstvy syr|cream cheese|philadel|smetanovy syr/, not: NOT_PLAIN_CHEESE, fat: [18, 30] },
  { id: "taveny-syr", name: "Tavený sýr", aliases: ["sýr tavený", "cheese processed", "cheese spread"], match: /taven\w* syr/, not: NOT_PLAIN_CHEESE, fat: [10, 22] },
  { id: "tvaruzky", name: "Olomoucké tvarůžky", aliases: ["tvarůžky olomoucké", "syrečky", "cheese olomouc"], match: /tvaruzk/, not: /smaz|obal|pomaz|tycink|brambur|chips|olej|aspik|gril|panev|bert/, few: true },
  { id: "cottage", name: "Cottage 4 %", aliases: ["sýr cottage", "cottage cheese", "cheese cottage"], match: /cottage/, not: NOT_PLAIN_CHEESE, fat: [3.5, 5.2] },
  { id: "cottage-7", name: "Cottage 7 %", aliases: ["sýr cottage", "cottage cheese", "cheese cottage"], match: /cottage/, not: NOT_PLAIN_CHEESE, fat: [6, 8], few: true },
  // Bread
  { id: "chleb", name: "Chléb konzumní", aliases: ["chleba", "chléb pšenično-žitný kmínový", "bread wheat rye", "bread white"], match: /\bchleb\b|\bchleba\b/, not: new RegExp(`${NOT_PLAIN_BREAD.source}|tou?st|celozr|^zitn|chleb zitn|semol|svetl`), fat: [0, 3], portions: [{ name: "Krajíc", amount: 50 }] },
  { id: "chleb-zitny", name: "Chléb žitný celozrnný", aliases: ["bread rye whole grain"], match: /celozr\w* .*zitn\w* .*chleb|zitn\w* .*celozr\w* .*chleb|chleb zitn\w* celozr/, not: /tou?st|psenic|knack|mouk|vret/, few: true, portions: [{ name: "Krajíc", amount: 50 }] },
  { id: "toust-bily", name: "Toustový chléb světlý", aliases: ["toust světlý", "toast white", "bread toast white"], match: /tou?st\w*/, not: new RegExp(`${NOT_PLAIN_BREAD.source}|celozr|vollk|integr|complet|whole|tmav|graham|sedl|taven|plat|avok|vajic|vejc|zit|muffin|hawai|syr`), fat: [1, 7], carbs: [42, 58], portions: [{ name: "Plátek", amount: 25 }] },
  { id: "toust-celozrnny", name: "Toustový chléb celozrnný", aliases: ["toust celozrnný", "toast whole grain", "bread toast whole grain"], match: /tou?st.*(celozr|vollk)|(celozr|vollk).*tou?st/, not: /protein|bezlep/, few: true, portions: [{ name: "Plátek", amount: 25 }] },
  { id: "rohlik", name: "Rohlík tukový", aliases: ["rohlíky", "rožok", "roll white", "bread roll"], match: /\brohlik\b|\brozok\b/, not: /sunk|rohlik cz|plnen|makov|cokol|orech|salam|graham|zitn|sladk|slun|syr/, few: true, portions: [{ kind: "piece", amount: 43 }] },
  { id: "bageta", name: "Bageta světlá", aliases: ["bagety", "baguette", "bread baguette"], match: /^(francouzsk\w* |psenicn\w* |mini |wheat )?(baget\w*|baguettes?)( psenicn\w*| svetl\w*| francouzsk\w*| brotchen| predpecen\w*| rolls)*$/, fat: [0, 5] },
  { id: "veka", name: "Veka", aliases: ["bread white loaf"], match: /\bveka\b/ },
  { id: "vanocka", name: "Vánočka", aliases: ["bread sweet christmas"], match: /vanock/, not: /cokol|mandl|lep/, few: true },
  { id: "tortilla", name: "Tortilla pšeničná", aliases: ["tortilly", "wrap", "tortilla wrap wheat"], match: /tortill/, not: /chips|kure|kurec|chicken|syr|kukur|corn|protein|celoz|whole|vollk|salsa|sunk|falaf|spen|rajc|bacon|sweet|nacho|mexic|bezlep/, fat: [4, 11], carbs: [42, 60] },
  { id: "knedlik-houskovy", name: "Knedlík houskový", aliases: ["knedlíky houskové", "houskový knedlík", "dumplings bread"], match: /houskov\w* .*knedl|knedl\w* .*houskov/, not: READY_MEAL, portions: [{ name: "Plátek", amount: 40 }] },
  // Meat
  { id: "sunka", name: "Šunka vepřová", aliases: ["ham", "ham pork"], match: /sunk/, not: /kruti|kruta|kurec|kure|hovez|pizza|baget|syr|salat|pomaz|send|parma|susen|serrano|omel|rizot|vegan|vajic|vejc|rohlik|toast|toust|croiss|tycin|chips|krem|test|kolac|prosc/, fat: [1, 6], carbs: [0, 3] },
  { id: "sunka-kureci", name: "Šunka kuřecí", aliases: ["kuřecí šunka", "krůtí šunka", "ham chicken", "ham turkey"], match: /(kurec|kruti).*sunk|sunk.*(kurec|kruti)/, not: /salat|baget|syr|pizza|send|vegan|tycin/, fat: [0, 4] },
  { id: "parky", name: "Párky", aliases: ["párek", "vídeňské párky", "sausages frankfurters", "hot dog sausage"], match: /\bpark(y|u)?\b|videnske/, not: /rohl|test|vegan|vege|kurec|krut|tofu|omac|listov|syr|cheddar|goud|drubez|gulas|hot dog|fazol/, fat: [15, 32], portions: [{ kind: "piece", amount: 50 }] },
  { id: "vysocina", name: "Salám Vysočina", aliases: ["vysočina", "trvanlivý salám", "salami"], match: /vysocin/, not: /maslo|\bfit\b/ },
  // Other
  { id: "tofu", name: "Tofu natural", aliases: ["tofu bílé", "tofu plain"], match: /tofu/, not: /uzen|smoked|marin|paliv|bazal|sezam|cizr|kari|curry|smaz|salat|pomaz|gril|bylin|parky|chil|kimchi|silken|hedvab|basil|bbq|gyros|cipolla|rasou|zelenin|spicy|koren|sausage|salam|minced|nat[ie]rk|past|wok|asij/, carbs: [0, 5] },
  { id: "kecup", name: "Kečup", aliases: ["ketchup", "tomato ketchup"], match: /\bkecup|ketchup/, not: /bez |zero|light|chips|snizen|prid|chil|curry|nachos|tyc|prich|deti|stevi|sugar|dyn|jalap|less|mene|protein/, fat: [0, 1.5], portions: [{ name: "Lžíce", amount: 17 }] },
  { id: "horcice", name: "Hořčice plnotučná", aliases: ["mustard"], match: /horcic/, not: /dij|\bmed|omack|kremz|semin|francouz|prich|chips|okurk|ovar|zrn|baget|tyc|losos|brambur|salat|marin|vepr|dress/, fat: [2, 10], portions: [{ name: "Lžička", amount: 5 }] },
  { id: "majoneza", name: "Majonéza", aliases: ["mayonnaise", "mayo"], match: /majonez|mayonn/, not: /light|salat|vegan|egg/, fat: [60, 85], portions: [{ name: "Lžíce", amount: 14 }] },
  { id: "tatarka", name: "Tatarská omáčka", aliases: ["tatarka", "tartar sauce"], match: /tatark|tatarsk\w* omac/, not: /light|smaz|hran|brambor|vegan/, fat: [25, 50], portions: [{ name: "Lžíce", amount: 15 }] },
  { id: "dzem", name: "Džem", aliases: ["marmeláda", "jam", "jam strawberry"], match: /dzem|marmelad|\bjam\b/, not: /bez |less|light|kolac|kobl|sus|kreker|buch|slanin|cibul|chil/, carbs: [45, 70], portions: [{ name: "Lžíce", amount: 20 }] },
  { id: "arasidove-maslo", name: "Arašídové máslo", aliases: ["peanut butter"], match: /arasid\w* (maslo|krem|past)|peanut butter/, not: /cok|choc|tycin|bar\b|susen|prich|protein|karam|cup|jam|cookie|topping|wysoko/, fat: [42, 60], portions: [{ name: "Lžíce", amount: 16 }] },
  { id: "cokolada-mlecna", name: "Čokoláda mléčná", aliases: ["mléčná čokoláda", "chocolate milk bar"], match: /mlecn\w* cokolad|milk chocolate|alpine milk|alpske mleko/, not: /tycin|susen|\bs\b|oris|orech|plnen|rozin|karam|jahod|oplat|bonb|draz|bez |cereal|with|mousse|vlocky|polev|vegan|ryz|chips|cookie|coconut|pekan|strawb|kastan|mand|salted|lanyz/, fat: [26, 38], carbs: [48, 64] },
  { id: "cokolada-horka", name: "Čokoláda hořká 70 %", aliases: ["hořká čokoláda", "chocolate dark 70%"], match: /(horka|dark|hork\w*).*(cokol|choc)|(cokol|choc).*(hork|dark)/, not: /tycin|susen|\bs\b|oris|orech|plnen|with|mal|visn|mand|bez |polev|orange|mint|sea salt|pistac|\bcup\b|strawb|chips/, fat: [36, 46], carbs: [28, 42] },
  { id: "okurky-kysele", name: "Okurky kyselé sterilované", aliases: ["okurka kyselá", "nakládané okurky", "pickles", "gherkins", "cucumbers pickled"], match: /okurk/, not: /salat|chips|hov|kure|limon|omac|pomaz|voda|mak|mas|send|tofu|losos|syr/, fat: [0, 1], carbs: [2, 12] },
];
