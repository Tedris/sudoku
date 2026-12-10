'use strict';
window.SUDOKU_REFERENCE = {
  intro: "A plain-language guide to every solving technique this game supports, each with a worked example on a real mid-solve position. Work through the tiers in order: master the basic scans before moving on to eliminations and chains.",
  techniques: [
    {
      id: "hidden-single",
      name: "Hidden Single",
      tier: "basic",
      summary: "A digit that fits in only one cell of a unit must go there.",
      body: [
        "Every digit must appear exactly once in each row, column, and box. Scan a unit digit by digit. If a digit fits in only one of the unit’s empty cells — because every other empty cell is blocked by that digit appearing in one of its peers — then the digit must go in that cell.",
        "Place it there. The digit is forced, so this is always safe, and filling the cell removes candidates from its peers, often revealing the next single."
      ],
      steps: [
        "Pick a unit (row, column, or box) and a digit.",
        "Check which empty cells of the unit can still hold the digit.",
        "If exactly one cell can, place the digit there.",
        "Repeat across units and digits; each placement unblocks more singles."
      ],
      example: {
        caption: "Row 5: only one cell can hold the 6.",
        grid: [4,9,0,0,0,0,0,3,1,0,0,1,4,0,0,2,0,8,0,0,0,0,0,0,6,4,0,1,0,8,0,0,6,0,0,3,3,4,0,0,0,8,0,2,0,5,6,0,7,0,0,0,8,0,0,1,0,0,0,7,0,6,5,7,0,3,6,9,4,0,1,0,0,0,0,0,5,0,3,0,0],
        targetCells: [44],
        elimCells: [],
        note: "In row 5, only R5C9 can hold the 6, so 6 is placed there."
      }
    },
    {
      id: "naked-single",
      name: "Naked Single",
      tier: "basic",
      summary: "A cell with exactly one candidate must take that digit.",
      body: [
        "Look at an empty cell and count its candidates — the digits not already ruled out by the cells sharing its row, column, or box. If exactly one candidate remains, the cell must be that digit.",
        "A consistent puzzle fills every cell, and this cell can hold nothing else, so placing the digit is safe. Write it in, erase it from its peers’ candidates, and keep scanning."
      ],
      steps: [
        "Scan the empty cells and count their candidates.",
        "When a cell has exactly one candidate, write that digit in it.",
        "Erase that digit from the candidates of all its peers.",
        "Repeat — placements quickly expose more singles."
      ],
      example: {
        caption: "R4C3 has a single candidate left.",
        grid: [0,0,3,0,9,0,6,0,0,0,1,7,0,0,0,0,0,9,6,0,0,2,0,1,0,0,0,1,0,0,0,6,4,0,8,2,0,6,2,0,7,9,0,4,5,8,7,4,1,2,5,0,0,0,2,0,5,6,1,0,0,3,8,0,0,0,5,4,0,2,0,7,7,3,6,0,8,0,0,0,0],
        targetCells: [29],
        elimCells: [],
        note: "R4C3 has just one candidate — 9 — so 9 is placed there."
      }
    },
    {
      id: "pointing",
      name: "Pointing",
      tier: "intermediate",
      summary: "If a digit’s candidates in a box all lie in one row or column, remove it from the rest of that line.",
      body: [
        "Inside a box, find a digit whose candidate cells all lie in a single row or column. The box must contain that digit somewhere, and those are the only cells that can hold it — so the digit lies on that line, inside the box.",
        "That uses up the line’s copy of the digit: no cell of the row outside the box can be it. Remove the digit from the rest of that row (or column) outside the box."
      ],
      steps: [
        "For each box, list the empty cells that can hold each digit.",
        "If a digit’s cells in the box all share one row or column, note that line.",
        "Remove the digit from the rest of that line, outside the box."
      ],
      example: {
        caption: "Box B2 confines the 1 to row 1.",
        grid: [4,0,0,0,0,6,0,5,8,0,9,0,3,2,8,0,4,0,0,6,0,0,0,0,9,1,3,0,0,6,8,0,7,5,0,0,5,0,0,6,0,0,4,0,0,0,4,9,2,0,0,6,8,1,0,0,4,0,3,2,0,0,0,2,3,0,5,0,0,0,9,0,6,0,0,0,0,4,3,7,0],
        targetCells: [3,4],
        elimCells: [1,2],
        note: "The 1s in box B2 all sit in row 1, so 1 leaves the rest of row 1 (R1C2, R1C3)."
      }
    },
    {
      id: "boxline",
      name: "Box-Line Reduction",
      tier: "intermediate",
      summary: "If a digit’s candidates in a row or column all lie in one box, remove it from the rest of that box.",
      body: [
        "This is pointing reversed. Scan a row or column: if a digit’s candidate cells there all fall inside one box, then that line’s copy of the digit must lie in the box.",
        "The box’s digit is already accounted for on that line, so no other cell of the box can be the digit. Remove the digit from the rest of the box outside the line."
      ],
      steps: [
        "For each row and column, list the empty cells that can hold each digit.",
        "If a digit’s cells in the line all lie in one box, note that box.",
        "Remove the digit from the rest of that box, outside the line."
      ],
      example: {
        caption: "Row 9 confines the 9 to box B8.",
        grid: [0,0,0,3,0,0,2,0,9,0,0,0,0,0,0,0,4,0,2,0,0,0,1,6,3,8,0,0,6,9,2,3,5,4,0,8,0,3,0,8,6,0,0,0,2,4,0,0,1,0,7,0,3,0,3,0,2,0,0,0,7,9,5,0,0,0,7,0,0,8,0,0,8,7,6,0,4,0,0,0,3],
        targetCells: [75,77],
        elimCells: [67,68],
        note: "The 9s in row 9 all sit in box B8, so 9 leaves the rest of B8 (R8C5, R8C6)."
      }
    },
    {
      id: "naked-pair",
      name: "Naked Pair",
      tier: "intermediate",
      summary: "Two cells in a unit holding the same two candidates lock those digits between them.",
      body: [
        "If two cells in the same row, column, or box each hold exactly the same two candidates, those two digits must live in those two cells — one each. They can go nowhere else in the unit.",
        "So the pair is locked: no other cell in the unit can be either digit. Remove both digits from every other empty cell of the unit."
      ],
      steps: [
        "Scan a unit for two cells with identical two-digit candidate lists.",
        "Confirm those two digits can go nowhere else in the unit.",
        "Remove both digits from the unit’s other empty cells."
      ],
      example: {
        caption: "Two cells in box 9 both hold only 3 and 6.",
        grid: [0,3,0,0,9,7,0,1,2,2,7,9,5,1,0,0,8,0,6,1,4,3,0,0,0,0,0,0,0,0,4,3,5,0,9,1,1,0,7,0,0,0,2,0,5,9,0,3,2,7,0,8,0,4,0,0,6,7,5,2,0,4,0,0,0,0,8,0,0,5,7,0,0,0,0,1,0,0,0,0,9],
        targetCells: [71,78],
        elimCells: [60,62,79],
        note: "R8C9 and R9C7 both hold only 3 and 6, so 3 and 6 leave the rest of box 9."
      }
    },
    {
      id: "hidden-pair",
      name: "Hidden Pair",
      tier: "intermediate",
      summary: "Two digits that each fit in only the same two cells of a unit are locked into them.",
      body: [
        "Scan a unit for two digits that each have exactly two possible cells — and the same two cells. Both digits must be placed in the unit, and neither can go anywhere else, so those two cells hold exactly those two digits.",
        "Once locked, any other candidate in those two cells is surplus. Remove it — the pair cannot hold a third digit, because the two digits it must contain already fill it."
      ],
      steps: [
        "For each unit, check each pair of digits.",
        "If both digits have exactly two candidate cells, and they are the same two cells, they are locked.",
        "Remove every other candidate from those two cells."
      ],
      example: {
        caption: "In box 1, the 4 and 5 have only two possible cells.",
        grid: [0,0,0,7,0,4,0,0,5,3,6,1,8,9,0,7,0,2,7,0,0,2,0,6,0,8,0,6,2,0,0,0,0,0,5,7,5,8,0,6,0,3,0,0,0,4,0,0,0,7,0,8,2,0,0,0,0,4,6,0,9,1,0,0,3,2,0,0,0,5,6,0,9,0,6,3,0,0,2,7,0],
        targetCells: [19,20],
        elimCells: [],
        note: "In box 1, the 4 and 5 fit only in R3C2 and R3C3, locking them and evicting the 9."
      }
    },
    {
      id: "naked-triple",
      name: "Naked Triple",
      tier: "intermediate",
      summary: "Three cells in a unit whose candidates cover exactly three digits lock them.",
      body: [
        "Find three cells in the same unit whose candidates together cover exactly three digits, with no cell holding anything outside that trio. Each of the three digits must go in one of the three cells.",
        "The unit needs all three digits and only these three cells can hold them, so the trio is locked. Remove those three digits from every other empty cell of the unit."
      ],
      steps: [
        "Scan a unit for three cells whose candidates cover exactly three digits.",
        "Confirm each of the three cells holds only candidates from that trio.",
        "Remove all three digits from the unit’s other empty cells."
      ],
      example: {
        caption: "Three cells in row 8 lock the digits 1, 2, and 8.",
        grid: [0,0,0,0,6,0,0,0,0,0,0,0,0,7,4,0,2,5,2,0,6,8,5,1,0,3,0,0,4,0,6,0,2,0,5,9,6,0,0,0,3,0,0,7,0,3,5,0,0,0,0,0,0,4,9,0,7,5,0,8,0,4,3,0,0,4,0,0,6,0,0,0,5,0,0,3,4,9,7,1,6],
        targetCells: [63,67,71],
        elimCells: [64,66,69,70],
        note: "R8C1, R8C5, and R8C9 cover exactly 1, 2, and 8, so those digits leave the rest of row 8."
      }
    },
    {
      id: "hidden-triple",
      name: "Hidden Triple",
      tier: "intermediate",
      summary: "Three digits confined to the same three cells of a unit must occupy them.",
      body: [
        "Scan a unit for three digits whose candidate cells all lie within a common set of three cells — and together they cover all three. Each digit must be placed in the unit and can only go in those three cells.",
        "So those three cells hold exactly those three digits, one each. Any other candidate in those cells is surplus — remove it."
      ],
      steps: [
        "For each unit, look for three digits whose possible cells lie within three cells.",
        "Confirm the three digits together cover all three cells.",
        "Remove every other candidate from those three cells."
      ],
      example: {
        caption: "In column 5, three digits are confined to three cells.",
        grid: [0,0,7,0,4,0,0,6,0,0,5,1,7,0,6,0,3,4,0,4,6,0,5,3,0,0,0,0,0,0,3,1,0,0,0,8,7,3,0,6,0,8,0,0,0,0,0,0,4,9,0,6,5,0,4,0,9,2,0,0,0,0,0,5,0,3,0,0,0,7,4,0,6,8,0,0,0,4,0,0,1],
        targetCells: [58,76,67],
        elimCells: [],
        note: "In column 5, the 3, 6, and 7 fit only in R7C5, R8C5, and R9C5, locking them and evicting the 8."
      }
    },
    {
      id: "x-wing",
      name: "X-Wing",
      tier: "advanced",
      summary: "A digit’s candidates forming a rectangle across two rows and two columns lets you remove it from those lines elsewhere.",
      body: [
        "Look for a digit that is a candidate in exactly two cells of two rows, with both rows using the same two columns — the four cells form a rectangle. The same idea applies with rows and columns swapped.",
        "Each row must place the digit in one of the two columns, and together the rows cover both columns — one apiece. So both columns get their digit inside the rectangle, and it appears nowhere else in those columns."
      ],
      steps: [
        "For a digit, find two rows where it is a candidate in exactly two cells each.",
        "Check that both rows use the same two columns (a rectangle).",
        "Remove the digit from the rest of those two columns, outside the rows.",
        "Also check the column direction: two columns sharing the same two rows."
      ],
      example: {
        caption: "The 3s in columns 1 and 7 form a rectangle over rows 5 and 6.",
        grid: [8,7,0,0,2,0,1,0,4,2,0,0,8,0,0,0,3,0,4,0,0,0,0,5,2,0,8,5,8,6,1,0,0,9,4,0,0,0,0,4,8,0,0,5,7,0,9,4,6,0,0,0,0,0,6,3,2,0,1,8,0,7,9,1,0,0,0,0,7,5,2,3,9,5,7,0,0,0,8,0,6],
        targetCells: [36,45,42,51],
        elimCells: [38,41,49,50],
        note: "The 3s in columns 1 and 7 both sit in rows 5 and 6, so 3 leaves the rest of those rows."
      }
    },
    {
      id: "swordfish",
      name: "Swordfish",
      tier: "advanced",
      summary: "Three rows each holding a digit in two cells, all within three columns, let you remove it from those columns elsewhere.",
      body: [
        "Find three rows where a digit is a candidate in exactly two cells each, and all those cells lie within the same three columns. The rows and columns form a 3×3 possibility block.",
        "Each row must place the digit inside the three columns, and no two rows can share a column. So the three rows use up all three columns — one each — and every column gets its digit from inside the block. The digit therefore appears nowhere else in those columns."
      ],
      steps: [
        "For a digit, find three rows each having exactly two candidate cells.",
        "Check that all six cells lie within exactly three columns.",
        "Remove the digit from the rest of those three columns, outside the rows.",
        "The column direction works the same way (three columns spanning three rows)."
      ],
      example: {
        caption: "The 4s in columns 4, 5, and 7 span exactly rows 4, 6, and 8.",
        grid: [0,8,3,0,6,4,0,9,0,6,0,1,9,5,8,3,0,0,4,0,0,7,0,0,0,6,0,3,6,7,0,0,1,0,5,0,8,4,0,0,9,2,1,0,6,0,0,2,5,0,0,0,0,0,0,0,6,0,2,5,0,4,8,0,0,8,0,3,7,0,1,2,0,0,4,6,8,9,5,3,7],
        targetCells: [30,66,31,49,33,51],
        elimCells: [35,53],
        note: "The 4s in columns 4, 5, and 7 all sit in rows 4, 6, and 8, so 4 leaves the rest of those rows."
      }
    },
    {
      id: "xy-wing",
      name: "XY-Wing",
      tier: "advanced",
      summary: "A pivot with two candidates and two wings sharing a third digit lets you remove that digit from cells seeing both wings.",
      body: [
        "Find a cell with exactly two candidates — the pivot — holding X and Y. Then find two wings: cells each holding exactly two candidates, one {X, Z} and the other {Y, Z}, where Z is a third digit. Each wing shares a unit with the pivot.",
        "The pivot is either X or Y. If it is X, the {X, Z} wing cannot be X, so it is Z; if it is Y, the {Y, Z} wing must be Z. Either way one wing is Z, so any cell that sees both wings cannot be Z."
      ],
      steps: [
        "Find a cell with exactly two candidates (the pivot).",
        "Find a wing sharing a unit with the pivot that holds one pivot digit plus a third digit Z.",
        "Find a second wing sharing a unit with the pivot that holds the other pivot digit plus the same Z.",
        "Remove Z from every empty cell that sees both wings."
      ],
      example: {
        caption: "Pivot R6C6 with wings R5C4 and R4C5.",
        grid: [0,4,0,8,0,0,1,0,9,0,0,7,0,0,3,5,0,8,0,0,0,0,5,0,7,2,0,0,0,4,0,0,2,6,9,0,0,0,0,0,9,1,0,8,5,3,5,0,6,7,0,2,0,1,0,6,5,0,0,0,0,0,3,0,2,0,0,0,0,0,0,0,9,8,1,0,0,0,0,7,2],
        targetCells: [50,39,31],
        elimCells: [30],
        note: "Pivot R6C6 forces wing R5C4 or R4C5 to be 3, so R4C4 (seeing both wings) cannot be 3."
      }
    },
    {
      id: "coloring",
      name: "Coloring",
      tier: "advanced",
      summary: "Chain a digit’s strong links into two colors; a cell seeing both colors cannot be the digit.",
      body: [
        "Pick a digit and find its strong links: units where the digit has exactly two candidate cells. One of those two cells must be the digit and the other cannot, so strong links chain, forcing alternating truth values.",
        "Color the chained cells alternately — red and blue. Each strong link forces its two cells to opposite values, so the chain has exactly two possible states: every red cell is the digit, or every blue cell is. An empty cell that sees at least one red and one blue cell cannot be the digit — if it were, it would rule out the digit in the red cell it sees, which flips the whole chain and makes the blue cell it sees the digit too, a contradiction."
      ],
      steps: [
        "Choose a digit and find its strong links (units with exactly two candidate cells).",
        "Chain the links; consecutive cells must hold opposite truth values.",
        "Color the chained cells alternately with two colors.",
        "Remove the digit from any empty cell that sees both colors."
      ],
      example: {
        caption: "A chain of strong links for the digit 2.",
        grid: [0,0,0,0,0,0,0,2,8,9,5,0,0,0,0,7,0,0,7,8,0,6,0,3,4,0,1,0,0,8,5,0,0,9,0,2,0,6,5,9,2,4,0,0,7,0,0,9,0,0,0,0,0,3,8,0,6,2,4,1,3,7,0,0,0,0,0,9,7,0,0,4,0,0,7,8,6,0,2,0,0],
        targetCells: [63,45,46,64],
        elimCells: [65],
        note: "The 2s chain through columns 1 and 2 and row 6; R8C3 sees both colors, so it cannot be 2."
      }
    },
    {
      id: "notation-discipline",
      name: "Snyder Notation",
      tier: "basic",
      summary: "Mark a digit in a unit only when it fits in two or fewer cells, and keep your notes tidy.",
      body: [
        "Snyder notation is a pencil-marking discipline: in any unit, mark down a digit only when it fits in two or fewer cells. If a digit fits in three or more cells of a unit, leave it unmarked — you will place it later without tracking it.",
        "This keeps your notes readable and your scanning fast. A digit marked in exactly two cells of a unit is a strong link for free, and sparse markings make pairs, triples, and chains stand out instead of drowning in clutter."
      ],
      steps: [
        "For each unit and digit, count how many cells can hold the digit.",
        "Mark the digit in those cells only if the count is two or fewer.",
        "Erase marks as digits are placed, and keep the grid tidy."
      ],
      example: null
    }
  ]
};
