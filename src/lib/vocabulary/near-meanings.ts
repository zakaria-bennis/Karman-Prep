// Which meanings are too near to stand beside each other in "Choose first" (choose.ts). Each line is one idea,
// by the words that carry it; two meanings that share a line, or a word of their own, are never offered together.
// Wide on purpose: a pair kept apart for nothing costs nothing, a second right answer costs trust.
const IDEAS: readonly string[] = [
  "not|without|against|reverse|nothing|none|no|un\\w+|lack\\w*|cannot|never|impossible|unable",
  "away|apart|break\\w*|cut|aside|off|leave|flee|separat\\w*|divid\\w*|split\\w*|distan\\w*|avoid\\w*|escape|keep away|scatter\\w*|spread\\w*|sift|widely|out",
  "above|over|up|upon|beyond|high\\w*|lift|rise|climb|exce\\w+|extreme\\w*|overcome|super\\w*|outside|too much|more than|further|farther|outward",
  "under|below|down|low\\w*|bottom|ground|fall|base|earth|land|slip|lie|sole|foot",
  "before|front|forward|forth|first|chief|principal|ahead|begin\\w*|earlier|future|early|plan\\w*|sign|coming|warn\\w*|happen before|prepar\\w*|prevent|acting first|starting|led to",
  "after|back|again|return|repeat\\w*|backward|likewise|also|recover|copy|copied",
  "in|into|inside|within|enclose\\w*|insider\\w*",
  "with|together|join\\w*|gather\\w*|flock|combin\\w*|merge|whole|one|single|alone|unif\\w*|bind|tie|connect\\w*|fasten|stick\\w*|cling|self|same|fit\\w*|agree\\w*|match\\w*|harmony|group|close|companion|collect",
  "around|surround\\w*|near\\w*|beside|past|circle|wheel|turn|roll|bend|twist|track|gird|limit\\w*|boundar\\w*|end|threshold|restrict\\w*|wander",
  "through\\w*|thorough\\w*|across|completely|fully|full|all|everywhere|whole|complete|every|many|much|abundan\\w*|plenty|plentiful|enough|several|countless|fill|great amounts|large|great|wide\\w*|broad|big\\w*|total|entire\\w*|swell|grow\\w*|increase|multiply|greater|bigger|larger|add\\w*|amount|fertil\\w*|a great deal|pile|heap|highest",
  "small\\w*|short\\w*|few|thin\\w*|little|less|tiny|half|part\\w*|brief|narrow|slight\\w*|scarc\\w*|weak\\w*|mild|soft|light|reduce|limit\\w*|cut|not enough|disappear\\w*|fade|wear\\w*|smaller|weaker|low energy|shallow|basic|undeveloped|temporary",
  "two|double|both|ten|tenth|hundred|hundredth|three|four|number|counting|zero|how much",
  "bad\\w*|wrong\\w*|false\\w*|impaired|abnormal|harm\\w*|difficult\\w*|worse|damage|destroy|trouble\\w*|hostil\\w*|anger|unfair\\w*|criticiz\\w*|condemn\\w*|scold|harsh\\w*|attack\\w*|blame|fault|rude|disrespect\\w*|belittle|enem\\w*|war|fight|strugg\\w*|hate|fear|pain|suffer|death|kill|wound|cheat\\w*|deceiv\\w*|mistaken|err|bitter|dislik\\w*|oppos\\w*|risk\\w*|danger|disapproval|punish\\w*|upset\\w*|threat|unfriendly|clash|severe|severity|intrude|argu\\w*|disagree\\w*|dispute|dismay|break\\w*|rival|against|disrupt\\w*|disturb\\w*|disorder|frighten|rough|reputation",
  "good|well|best|better|beaut\\w*|kind|kindness|favor|support\\w*|help\\w*|improve|praise|respect\\w*|honor|admir\\w*|value|fam\\w+|worth\\w*|pleas\\w*|thanks|friend\\w*|love|liking|generous|health|save|skill\\w*|calm\\w*|peace|satisf\\w*|comfort|nice|sacred|holy|revere|awe|care|careful\\w*|sensible|fix|right|adorn|attract\\w*|appealing|lucky|luck|chance|easy|easily|fair\\w*|trust\\w*|honest|sincere|enthusias\\w*|eager|perfect|harmless|clever\\w*|wise|positive|grow|decorat\\w*|hopeful|cheerful\\w*|peaceful|proper|art|muse|convenient|clean|fresh|free",
  "do|act|action|deed|make|work|perform|drive|build|create|produc\\w*|cause\\w*|bring\\w*|result\\w*|happen\\w*|effect\\w*|make or grow|shape|form|craft|invent\\w*|effort|power\\w*|able|ability|strong\\w*|strength\\w*|force|energy|lively|firm\\w*|solid|hard|stiff|tough|thick|heavy|dense|intense|fast\\w*|speed\\w*|swift|rush|quick\\w*|sudden\\w*|sooner|slow\\w*|boost|gradual\\w*",
  "say|speak|tell|voice|call|word\\w*|shout|cry|sing|song|sound|tone|message|report|name|ask|urge|encourage|pray|announce|express\\w*|mention|state|stating|explain|claim\\w*|statement|debate|tongue|language|answer|warn|writing|write|written|letter|record|book|quote|sum up|summary|publicly|openly|direct\\w*|request\\w*|demand|reveal|joking|loud\\w*|hear|creak|rattle|breathe|blow|text|laugh|admit",
  "see\\w*|look\\w*|show\\w*|appear\\w*|search|examin\\w*|image|witness|watch\\w*|view|notice\\w*|clear\\w*|bright|shin\\w*|light|white|dark|black|color|visible|hidden|hide|cover|cloak|veil|secret\\w*|mysterious|understand|understood|vague|confus\\w*|unclear|obvious|observ\\w*|detail\\w*|careful\\w*|surface|awake|face|mark\\w*|model|symbol|example|typical|distinctive|emphasi\\w*|highlight|picture|paint|meaning|discover|puzzle|riddle|known|know\\w*|recogniz\\w*|find|found|code|surprise|perceive|complicated|layers|tangle\\w*|untangle|discern",
  "load|burden|weigh|heavy|hold|have|take|seize|grasp|get|obtain|buy|carry|keep\\w*|touch\\w*|possess|restrain|give|gift|pay|send|pledge|promise|entrust|share|offer\\w*|provide|stay|continue|remain|abandon|let go|give up|reject\\w*|refus\\w*|accept\\w*|obey\\w*|willing|unwilling|refuse|giving|serve|hang|bear|endure|drain|swallow|suck|eat|choose|choice\\w*|decide\\w*|freedom|release|need\\w*|necessary|unnecessary|required|important|importance|matter|lose|loss|wish\\w*|want\\w*|spend\\w*",
  "go|goes|move\\w*|walk|step|run|come|coming|pass|road|way|follow\\w*|path|foot|tread|travel|slide|swing|flow|wave|stream|water|sea|ship|pour|river|bank|shore|harbor|migrat\\w*|jump|leap|chang\\w*|vary|irregular\\w*|random|unstable|unplanned|order|still|stop\\w*|starting|block\\w*|prevent\\w*|slow down|obstacle|progress|cancel\\w*|delay|hold back|sit|stand|place|put|set|house|home|settle\\w*|position|sleep|rest|quiet\\w*|relaxed|lazi\\w*|lay|steady|different|fixed|odd|unusual|unconventional|new|original|older|old|recent|newer|replac\\w*|unlike|differ\\w*|deviat\\w*|mismatch|gap|normal|expected|other|mixed|like|similar|equal|even|imitate|doubt\\w*",
  "throw|push|press|strike|beat|drive|thrust|pull|draw\\w*|stretch|pressure|project|jut|rub|scrape|shake|clap|stir|cast|rip|burst",
  "cut|break|sharp|point|pierce|scrape|stone|cutting|pebble",
  "weave|woven|fold\\w*|string|knot|tie|text",
  "think\\w*|mind|reason\\w*|idea\\w*|judg\\w*|decid\\w*|believ\\w*|belief\\w*|opinion\\w*|feel\\w*|remember|remind\\w*|spirit|reckon|teach|learn|theory|guess\\w*|assum\\w*|certain\\w*|sure|uncertain|prov\\w*|evidence|confirm|deny|test|try|true|truth|real|genuine|exist\\w*|accurate|contradict\\w*|quality|attitude|emotion|worr\\w*|concern|interest|purpose|soul|personal|stubborn\\w*|determined|confident|bold|proud|modest|pretend\\w*|sad\\w*|gloom\\w*|excite\\w*|doubt\\w*|smug|self-denial|insight|logic",
  "law|rule\\w*|judge|order|power|master|right|norm|standard|govern\\w*|authority|official\\w*|legal|arrest|duty|respons\\w*|punish\\w*|formal\\w*|custom|traditional|traditions|lead|head|straight|correct|lord|citizen|people|human|person|city|public|cultural|someone|others|guest|host|father|household|birth|born|life|live|young|offspring|author\\w*|originat\\w*|flesh|body|heart|blood|hand|arm|finger|nerve|tree|root|seed|flower|nature|natural\\w*|world|universe|star|day|time|year|long|last\\w*|period|old|ancient|times|lasting|burn|heat|boil|hot|box|hollow|empty|island|cloud|space|center|middle|pole|line|flat|plain\\w*",
];
const RULES = IDEAS.map((line) => new RegExp(`(?<![\\w-])(?:${line})(?![\\w-])`, "i"));

/** Words that say nothing of the meaning. */
const SMALL = new Set(
  "about another being especially involving kind making making; often people person quality something someone somebody sometimes thing things very which while without another's others whether usually rather acting actions extremely".split(
    " "
  )
);
/** The start of each word that counts: "stubborn" and "stubbornly" are one. */
const starts = (meaning: string) =>
  (meaning.toLowerCase().match(/[a-z]{4,}/g) ?? [])
    .filter((w) => !SMALL.has(w))
    .map((w) => `w:${w.slice(0, 5)}`);

export function ideasOf(meaning: string): Set<string> {
  return new Set([
    ...RULES.flatMap((r, i) => (r.test(meaning) ? [`i:${i}`] : [])),
    ...starts(meaning),
  ]);
}

/** Words whose meanings read alike though they share no word, found by reading every set of choices. */
const ALIKE: readonly string[] = [
  "dispel refute debunk decry impugn",
  "assuage placate appease mitigate ameliorate abate subside",
  "undermine detract depreciate denigrate disparage attenuate",
  "efface decimate nullify rescind",
  "candid veritable conscientious scrupulous",
  "desultory intermittent sporadic haphazard arbitrary",
  "propensity hallmark affinity partiality",
  "inconsequential imperceptible subtle immaterial tangential infinitesimal diminutive",
  "concede placate appease acquiesce deference",
  "invoke engender induce elicit foment precipitate catalyst entice",
  "stipulate concur entail",
];
const GROUPS = ALIKE.map((line) => new Set(line.split(" ")));
export const alike = (a: string, b: string) => GROUPS.some((g) => g.has(a) && g.has(b));
