import type { Lesson } from "../types";

const lesson: Lesson = {
  id: "rw-evidence-from-a-text",
  spot: "The question asks which quotation most effectively illustrates the claim. The claim is usually the last sentence before the question.",
  rules: [
    "Split the claim into parts",
    "One quote must prove every part",
    "Right person, right feeling",
  ],
  figure: {
    kind: "passage",
    text: "Claim: the speaker is both excited and nervous about the first day at a new school. Quote: “My new shoes are bright as morning, but my hands won't stop their shaking.”",
    marks: [
      { find: "excited", tone: "gold", note: "part 1" },
      { find: "nervous", tone: "blue", note: "part 2" },
      { find: "bright as morning", tone: "gold", note: "proves part 1" },
      { find: "my hands won't stop their shaking", tone: "blue", note: "proves part 2" },
    ],
  },
  strategy: {
    name: "Split the claim",
    steps: [
      "Find the claim, usually the sentence right before the question.",
      "Split it into its parts, such as proud and worried. If the claim makes only one point, say that point in a few words.",
      "Predict what a quotation must show to prove each part.",
      "Test each quotation against every part, and keep the one that proves them all.",
    ],
  },
  tries: [
    {
      text: "Which quotation from the story most effectively illustrates the claim?",
      passage:
        "In a short story, a boy named Theo starts his first job at a busy restaurant. The story suggests that Theo is nervous about the job but also proud to have it.",
      choices: [
        "“Theo's hands shook as he carried the first plates to the tables.”",
        "“The restaurant was always busy on Friday nights.”",
        "“Theo tied his apron with shaking hands, yet he smiled each time he caught sight of the name tag pinned to his shirt.”",
        "“His manager said she was proud of how fast he learned.”",
      ],
      right: 2,
      why: "The claim has two feelings, nervous and proud, so the quotation must show both. Shaking hands show nerves, and smiling at his name tag shows pride. The plates quotation shows only nerves, the **Half the claim** trap, and the manager's pride is the **Wrong person** trap.",
      twin: {
        text: "Which quotation from the novel most effectively illustrates the claim?",
        passage:
          "In a novel, a girl named June leaves her small town to attend college in a big city. The novel suggests that June is excited about the city but also lonely there.",
        choices: [
          "“June's roommate said the city felt too loud.”",
          "“June walked the bright streets every evening, thrilled by the crowds, and then ate dinner alone in her quiet room.”",
          "“June was thrilled by the crowds and the bright lights of the streets.”",
          "“The college's library stayed open until midnight.”",
        ],
        right: 1,
        why: "The claim pairs excitement with loneliness, and only the second quotation shows both: thrilled by the crowds, then dinner alone. The third shows only excitement, the **Half the claim** trap, and the roommate's view is the **Wrong person** trap.",
      },
    },
    {
      text: "Which quotation from the poem most effectively illustrates the claim?",
      passage:
        "In a poem, the speaker describes an old oak tree that was cut down. The speaker admires how long the tree stood but grieves that it is gone.",
      choices: [
        "“The road crew came on Monday with their saws.”",
        "“Three hundred winters you stood against the wind; now only a stump remains, and I miss your shade.”",
        "“How tall and strong you stood, the proudest tree on the hill.”",
        "“The neighbors said the tree's roots had cracked the sidewalk.”",
      ],
      right: 1,
      why: 'The claim has admiration and grief, so the line must show both. "Three hundred winters you stood" admires the tree, and "I miss your shade" grieves. The proud-tree line has only admiration, the **Half the claim** trap.',
      twin: {
        text: "Which quotation from the poem most effectively illustrates the claim?",
        passage:
          "In a poem, the speaker describes an old movie theater that has closed. The speaker praises the joy the theater once brought but is saddened that it has closed.",
        choices: [
          "“How grand you were, the brightest marquee on Main Street.”",
          "“The owner sold the building to a bank last spring.”",
          "“Children lined up for tickets on Saturday mornings.”",
          "“You filled a thousand summer nights with laughter; now your doors are chained, and the street is dark without you.”",
        ],
        right: 3,
        why: "The claim pairs praise for the joy the theater gave with sadness that it closed. Only the last line has both: laughter on summer nights, then chained doors and a dark street. The marquee line is only praise, the **Half the claim** trap.",
      },
    },
    {
      text: "Which quotation from the book most effectively illustrates the claim?",
      passage:
        "In an 1890 book about gardens, the author claims that a garden teaches patience better than any school does.",
      choices: [
        "“A garden needs water, light and good soil.”",
        "“No teacher ever taught me to wait as well as one slow row of beans did.”",
        "“I learned to read and to count at the village school.”",
        "“My neighbor's garden was the finest in the town.”",
      ],
      right: 1,
      why: "The claim makes one point: a garden teaches patience better than a school. Only the second quotation says so: a row of beans taught the author to wait better than any teacher did. The other three mention gardens or school, but none of them is about learning patience.",
      twin: {
        text: "Which quotation from the essay most effectively illustrates the claim?",
        passage:
          "In a 1905 essay, the author claims that walking is the best way to get to know a city.",
        choices: [
          "“The city has more than forty bridges.”",
          "“I walked to work each morning to save the fare.”",
          "“The trams were full at every hour of the day.”",
          "“I rode through the city for years, and I never knew its streets until I crossed them on foot.”",
        ],
        right: 3,
        why: "The claim makes one point: walking is the best way to get to know a city. Only the last quotation says so: riding taught the author little, and walking made the streets known. Walking to work to save money is on the topic, but it is not about getting to know the city.",
      },
    },
  ],
  traps: [
    {
      name: "Half the claim",
      text: "The quote proves one part only. It feels right because it matches the first word of the claim you notice.",
    },
    {
      name: "Same topic, wrong point",
      text: "The quote mentions the subject, such as the boat or the market, but not the feeling or action the claim names.",
    },
    {
      name: "Wrong person",
      text: "The quote shows the right feeling, but about a different character. Check who feels it.",
    },
  ],
  quiz: [
    {
      passage:
        "In a poem, the speaker stands alone on a beach at night, looking out at the water. The speaker feels both amazed by the ocean and very small beside it.",
      text: "Which quotation from the poem most effectively illustrates the claim?",
      choices: [
        "“The waves roll in, and the tide slips out again.”",
        "“Oh, wide and shining water, how you dazzle me, and how you shrink me to a grain of sand.”",
        "“How brilliant you are, endless sea, glittering to the edge of the world.”",
        "“My sister stood on the dune and felt tiny beside the waves.”",
      ],
      right: 1,
      why: "Split the claim: amazed, and small. How you dazzle me proves amazed, and shrink me to a grain of sand proves small, so that quote checks both boxes. The glittering sea quote shows only amazement, half the claim. The waves rolling in is the same topic with no feeling. The sister feels small, but she is the wrong person.",
      subject: "reading",
    },
    {
      passage:
        "In a novel, a character named Owen works long hours at his family's bakery in a quiet town. The novel suggests that Owen is hardworking but lonely.",
      text: "Before reading the quotations, what should a student do first?",
      choices: [
        "Choose the quotation that shows Owen working hardest.",
        "Look for the quotation with the strongest feeling in it.",
        "Split the claim into its two parts: hardworking and lonely.",
        "Pick the quotation that names Owen most often.",
      ],
      right: 2,
      why: "The first move is to split the claim into its parts, hardworking and lonely, so you know the quote must prove both. Choosing the hardest-working quote leads to half the claim. The strongest feeling might belong to the wrong person or the wrong feeling. Naming Owen often is the same topic, wrong point trap: mentioning him proves nothing.",
      subject: "reading",
    },
    {
      passage:
        "In a story, Lena is running her first race. The story suggests that Lena is nervous before the race but calm once it begins. A student chose this quotation: “Lena's legs trembled as she waited at the starting line.”",
      text: "Why is the student's choice wrong?",
      choices: [
        "It proves only that Lena is nervous, not that she is calm once the race begins.",
        "It describes a different runner, not Lena.",
        "It is about running, but it shows no feeling at all.",
        "It describes the end of the race instead of the start.",
      ],
      right: 0,
      why: "The student fell for half the claim. Trembling legs prove Lena is nervous before the race, but nothing in the quote shows her calm once it begins. The quote is about Lena, not another runner, so it is not the wrong person. It does show a feeling, nerves. It describes the start, at the starting line, not the end.",
      subject: "reading",
    },
    {
      passage:
        "A story describes a young beekeeper named Sam who checks his hives before a summer storm. Sam is proud of his hives but worried about what the storm will do to them.",
      text: "Four questions could be asked about this story. Which one calls for splitting a claim and testing quotations?",
      choices: [
        "Which choice best states the main idea of the text?",
        "According to the text, how many hives does Sam keep?",
        "Which finding, if true, would most directly support the beekeepers' hypothesis?",
        "Which quotation from the story most effectively illustrates the claim?",
      ],
      right: 3,
      why: "Only the quotation question asks you to prove a claim with words from the work, so it needs this strategy. The finding question looks alike, but it asks about research results and a hypothesis, which is evidence from research. The main idea question asks for the point of the whole text. How many hives asks for one key detail.",
      subject: "reading",
    },
    {
      passage:
        "In a novel, the narrator spends a summer on his grandfather's farm. The novel suggests that the narrator at first finds the farm dull but comes to treasure it by the end of the summer.",
      text: "Which quotation from the novel most effectively illustrates the claim?",
      choices: [
        "“The farm had forty cows, two tractors and a creek that ran dry in July.”",
        "“My first week, I could think of nothing but how boring the fields were.”",
        "“In June the days stretched empty and slow; by August I counted each sunrise over the barn as something I could not bear to lose.”",
        "“Grandfather loved that farm more than anything in the world.”",
      ],
      right: 2,
      why: "Split the claim: dull at first, then treasured by the end. Empty and slow in June proves the first part, and a sunrise he could not bear to lose by August proves the second. The boring first week shows only the start, half the claim. The cows and tractors quote is the same topic with no feeling. Grandfather's love is the wrong person.",
      subject: "reading",
    },
  ],
};

export default lesson;
