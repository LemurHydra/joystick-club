/* Cabinets 71-95 */

export const FOURTH = [
  {
    "id": "crossword",
    "no": "71",
    "title": "Mini Crossword",
    "kind": "Word",
    "era": "1913",
    "blurb": "Four by four, eight clues, and one small grid to fill.",
    "goal": "Fill the four-by-four grid from the across and down clues. Click a square and type; click it again to switch direction. Check marks any wrong letters without telling you the right ones.",
    "controls": [
      "Click a square, then type",
      "Click the same square to switch direction",
      "Arrow keys move, Check marks mistakes"
    ],
    "scoreLabel": "Time",
    "bestLabel": "Fastest solve",
    "lowerIsBetter": true,
    "unit": "s"
  },
  {
    "id": "quickmath",
    "no": "72",
    "title": "Quick Math",
    "kind": "Brain",
    "era": "1985",
    "blurb": "Sixty seconds of sums, products and small divisions. Four answers, one right.",
    "goal": "Read the question and pick the right answer from four. Correct answers score a point; wrong ones only cost you time. Sixty seconds makes the score.",
    "controls": [
      "Click or tap an answer",
      "Sixty seconds on the clock",
      "A wrong answer costs time, not points"
    ],
    "scoreLabel": "Correct",
    "bestLabel": "Best run",
    "lowerIsBetter": false,
    "unit": ""
  },
  {
    "id": "twentyfour",
    "no": "73",
    "title": "24 Game",
    "kind": "Brain",
    "era": "1988",
    "blurb": "Four numbers, four operators, and one target: twenty-four.",
    "goal": "Pick a tile, an operator and a second tile to combine them. Work down to a single number. If it is 24 the puzzle is solved. Five puzzles per run.",
    "controls": [
      "Click a tile, then an operator, then another tile",
      "Undo takes back the last combine",
      "Reset puzzle restores all four numbers"
    ],
    "scoreLabel": "Solved",
    "bestLabel": "Best run",
    "lowerIsBetter": false,
    "unit": ""
  },
  {
    "id": "bulls",
    "no": "74",
    "title": "Bulls and Cows",
    "kind": "Brain",
    "era": "1970",
    "blurb": "A four-digit code, ten guesses, and two numbers to work from.",
    "goal": "Guess a secret four-digit code. A bull is a digit in the right place, a cow is a digit the code holds in the wrong place. Digits may repeat. Fewer guesses is better.",
    "controls": [
      "Type digits or use the keypad",
      "Lock guess scores bulls and cows",
      "Ten guesses per code"
    ],
    "scoreLabel": "Guesses",
    "bestLabel": "Fewest guesses",
    "lowerIsBetter": true,
    "unit": ""
  },
  {
    "id": "primes",
    "no": "75",
    "title": "Prime Hunt",
    "kind": "Brain",
    "era": "1990",
    "blurb": "Two-digit numbers, some prime, some not. Tap only the primes.",
    "goal": "Tap every prime number on the board and leave the composites alone. Each prime scores a point, each wrong tap takes one back, and the board refills once it is clear.",
    "controls": [
      "Click or tap a number",
      "Wrong taps cost a point",
      "Sixty seconds per run"
    ],
    "scoreLabel": "Score",
    "bestLabel": "Best score",
    "lowerIsBetter": false,
    "unit": ""
  },
  {
    "id": "digitspan",
    "no": "76",
    "title": "Digit Span",
    "kind": "Brain",
    "era": "1991",
    "blurb": "Digits flash, then vanish. Type them back and get one more digit next time.",
    "goal": "Watch the digits appear one at a time, then type the sequence back in order. Every correct sequence adds a digit. One mistake ends the run.",
    "controls": [
      "Watch the digits flash",
      "Type them back with the keypad",
      "One mistake ends the run"
    ],
    "scoreLabel": "Span",
    "bestLabel": "Longest span",
    "lowerIsBetter": false,
    "unit": ""
  },
  {
    "id": "chimp",
    "no": "77",
    "title": "Chimp Test",
    "kind": "Brain",
    "era": "2011",
    "blurb": "Numbers hide the moment you click one. Remember where the rest were.",
    "goal": "Click the squares in order from 1. The numbers hide after your first click, so the order has to live in your head. Clear the board and it grows by one tile.",
    "controls": [
      "Click the tiles in counting order",
      "Numbers hide after the first click",
      "One wrong tile ends the run"
    ],
    "scoreLabel": "Cleared",
    "bestLabel": "Best level",
    "lowerIsBetter": false,
    "unit": ""
  },
  {
    "id": "piano",
    "no": "78",
    "title": "Piano Tiles",
    "kind": "Reflex",
    "era": "2014",
    "blurb": "Four lanes, falling tiles, and one line you must not miss.",
    "goal": "Tiles drop down four lanes. Tap a lane, or press D F J K, as each tile crosses the paper line. A missed tile costs one of three lives, and the fall speeds up the longer you last.",
    "controls": [
      "Tap a lane or press D F J K",
      "Hit the tile as it reaches the line",
      "Three misses ends the run"
    ],
    "scoreLabel": "Tiles hit",
    "bestLabel": "Best run",
    "lowerIsBetter": false,
    "unit": ""
  },
  {
    "id": "clickspeed",
    "no": "79",
    "title": "Click Speed",
    "kind": "Reflex",
    "era": "2010",
    "blurb": "Ten seconds, one pad, and an honest count of your clicking.",
    "goal": "Hit the pad as many times as you can in ten seconds. The counter shows clicks and clicks per second. Space bar or Enter counts too.",
    "controls": [
      "Click or tap the pad",
      "Space bar counts as a click",
      "Ten seconds per score"
    ],
    "scoreLabel": "Clicks",
    "bestLabel": "Best run",
    "lowerIsBetter": false,
    "unit": ""
  },
  {
    "id": "oddone",
    "no": "80",
    "title": "Odd One Out",
    "kind": "Reflex",
    "era": "2009",
    "blurb": "A grid of identical tiles hides one in a slightly lighter shade.",
    "goal": "Click the tile whose shade is slightly off. Every few finds the grid grows a row and the shade gap narrows. A wrong click costs two seconds of the minute.",
    "controls": [
      "Click the differently shaded tile",
      "The grid grows as you find them",
      "Wrong clicks cost two seconds"
    ],
    "scoreLabel": "Tiles found",
    "bestLabel": "Best run",
    "lowerIsBetter": false,
    "unit": ""
  },
  {
    "id": "numberhunt",
    "no": "81",
    "title": "Number Hunt",
    "kind": "Reflex",
    "era": "1995",
    "blurb": "Twenty-five numbers scattered on a grid, and a clock that does not wait.",
    "goal": "Click the numbers in order from one to twenty-five. The clock starts on the first click and every wrong number adds a second to your time.",
    "controls": [
      "Click 1 to 25 in order",
      "Wrong numbers add a second",
      "Fastest clear is the score"
    ],
    "scoreLabel": "Time",
    "bestLabel": "Fastest clear",
    "lowerIsBetter": true,
    "unit": "s"
  },
  {
    "id": "stroop",
    "no": "82",
    "title": "Ink Test",
    "kind": "Reflex",
    "era": "1990",
    "blurb": "The word says one colour, the ink says another. Trust the ink.",
    "goal": "A colour name appears printed in a different colour. Pick the ink colour, not the word, from four buttons. A wrong pick takes a point back across sixty seconds.",
    "controls": [
      "Pick the colour of the ink",
      "Ignore what the word says",
      "A wrong pick costs a point"
    ],
    "scoreLabel": "Correct",
    "bestLabel": "Best run",
    "lowerIsBetter": false,
    "unit": ""
  },
  {
    "id": "gomoku",
    "no": "83",
    "title": "Five In A Row",
    "kind": "Strategy",
    "era": "700 BC",
    "blurb": "Thirteen squares each way and one unbroken line of five to win it.",
    "goal": "You are red and move first. Place a stone on any empty point; five of yours in a row — across, down or diagonally — wins. The house scores every open run it can see, so a lazy three becomes its four.",
    "controls": [
      "Click an empty point to place a stone",
      "Five in a line wins",
      "Restart clears the board"
    ],
    "scoreLabel": "Wins",
    "bestLabel": "Best streak",
    "lowerIsBetter": false,
    "unit": ""
  },
  {
    "id": "dots",
    "no": "84",
    "title": "Dots and Boxes",
    "kind": "Strategy",
    "era": "1889",
    "blurb": "Six by six dots, a field of lines, and twenty-five boxes to claim.",
    "goal": "Click a line between two dots. Complete the fourth side of a box and you claim it and move again. The house takes finished boxes greedily, so the fight is over the last safe line on the board. Most boxes wins.",
    "controls": [
      "Click a line to draw it",
      "A completed box scores and keeps your turn",
      "Most boxes when the grid fills wins"
    ],
    "scoreLabel": "Your boxes",
    "bestLabel": "Best streak",
    "lowerIsBetter": false,
    "unit": ""
  },
  {
    "id": "hex",
    "no": "85",
    "title": "Hex",
    "kind": "Strategy",
    "era": "1942",
    "blurb": "Join your two edges with an unbroken chain of hexes. The board never draws.",
    "goal": "You are red and own the top and bottom edges: build a chain of your hexes between them. The house joins left to right. Hexes touch on six sides and one of you must connect, so every game ends in a win.",
    "controls": [
      "Click an empty hex to claim it",
      "Chain the top edge to the bottom",
      "The house builds left to right"
    ],
    "scoreLabel": "Wins",
    "bestLabel": "Best streak",
    "lowerIsBetter": false,
    "unit": ""
  },
  {
    "id": "morris",
    "no": "86",
    "title": "Nine Men's Morris",
    "kind": "Strategy",
    "era": "1400 BC",
    "blurb": "Nine pieces, twenty-four points, and lines that bite when they close.",
    "goal": "Place nine pieces, then slide them along the lines. Three in a line is a mill: it takes a house piece. Down to two pieces, or no move left, and the board is lost. With three pieces left you may fly anywhere.",
    "controls": [
      "Click a point to place, then a piece and a marked point",
      "A mill removes a house piece",
      "Two pieces left loses"
    ],
    "scoreLabel": "Wins",
    "bestLabel": "Best streak",
    "lowerIsBetter": false,
    "unit": ""
  },
  {
    "id": "ladders",
    "no": "87",
    "title": "Snakes and Ladders",
    "kind": "Strategy",
    "era": "1892",
    "blurb": "A hundred squares, seven ladders, seven snakes, one die and no mercy.",
    "goal": "Roll the die and race the house to square one hundred. Ladders lift you, snakes drop you, and you must land exactly on the last square — overshoot and you stay put. Nothing to decide but when to press roll.",
    "controls": [
      "Click Roll to throw the die",
      "Ladders climb, snakes slide",
      "Land exactly on a hundred to win"
    ],
    "scoreLabel": "Your square",
    "bestLabel": "Best streak",
    "lowerIsBetter": false,
    "unit": ""
  },
  {
    "id": "backgammon",
    "no": "88",
    "title": "Backgammon",
    "kind": "Strategy",
    "era": "3000 BC",
    "blurb": "Twenty-four points, two dice, and a lone checker worth hitting.",
    "goal": "You are red, running from the far end down to your home board. Roll, click a checker, then a marked point. A single house checker on a point can be hit and sent to the bar, where it must re-enter before anything else moves. Clear all fifteen off the board first.",
    "controls": [
      "Roll, then click a checker and a marked point",
      "Hit a lone house checker to send it to the bar",
      "Bear off all fifteen to win"
    ],
    "scoreLabel": "Checkers off",
    "bestLabel": "Best streak",
    "lowerIsBetter": false,
    "unit": ""
  },
  {
    "id": "battleship",
    "no": "89",
    "title": "Battleship",
    "kind": "Strategy",
    "era": "1931",
    "blurb": "Eight squares a side, four ships, and a house that hunts what it hits.",
    "goal": "Fire at the house waters square by square. Four ships hide in the grid; a hit tells you where to look next, and the house does the same to your fleet. Sink all four of its ships before it sinks yours.",
    "controls": [
      "Click a square in the house waters to fire",
      "Hits and misses stay marked",
      "Sink all four ships to win"
    ],
    "scoreLabel": "Wins",
    "bestLabel": "Best streak",
    "lowerIsBetter": false,
    "unit": ""
  },
  {
    "id": "geese",
    "no": "90",
    "title": "Fox and Geese",
    "kind": "Strategy",
    "era": "1400",
    "blurb": "One fox against thirteen geese on a cross of points. Numbers or speed.",
    "goal": "You are the fox at the bottom of the cross. Move one point at a time, or jump a goose to take it. The geese only shuffle forward and sideways, but thirteen of them can pen you in. Escape and eat — trap the fox and the flock wins.",
    "controls": [
      "Click the fox, then a marked point",
      "Jump a goose to capture it",
      "No move left and the geese win"
    ],
    "scoreLabel": "Wins",
    "bestLabel": "Best streak",
    "lowerIsBetter": false,
    "unit": ""
  },
  {
    "id": "war",
    "no": "91",
    "title": "Card War",
    "kind": "Card",
    "era": "1900",
    "blurb": "Flip, compare, take the pile. Equal ranks start a war you can lose badly.",
    "goal": "Both sides flip the top card and the higher rank takes both. Equal ranks mean war: three cards face down each, then flip again. Run the house out of cards before it runs you out.",
    "controls": [
      "Click Flip to turn a card",
      "Higher rank takes the war pile",
      "A tie starts a three-card war"
    ],
    "scoreLabel": "Win streak",
    "bestLabel": "Best streak",
    "lowerIsBetter": false,
    "unit": ""
  },
  {
    "id": "yahtzee",
    "no": "92",
    "title": "Five Dice",
    "kind": "Card",
    "era": "1956",
    "blurb": "Five dice, three rolls, thirteen boxes. Fill the card without wasting a line.",
    "goal": "Roll five dice, hold the ones you like, and roll twice more. Then score one of thirteen categories. Every box gets used once, and the total is your score.",
    "controls": [
      "Roll, then click dice to hold them",
      "Click a category to score it",
      "Thirteen rounds make one total"
    ],
    "scoreLabel": "Total",
    "bestLabel": "Best total",
    "lowerIsBetter": false,
    "unit": ""
  },
  {
    "id": "higher",
    "no": "93",
    "title": "Higher or Lower",
    "kind": "Card",
    "era": "1970",
    "blurb": "One card showing, one coming. Call it right and the streak grows.",
    "goal": "Call whether the next card is higher or lower than the one showing. Every right call adds to the streak. A wrong call — or an equal rank — ends the run.",
    "controls": [
      "Click Higher or Lower",
      "Right calls build the streak",
      "An equal rank counts as a miss"
    ],
    "scoreLabel": "Streak",
    "bestLabel": "Best streak",
    "lowerIsBetter": false,
    "unit": ""
  },
  {
    "id": "pyramid",
    "no": "94",
    "title": "Pyramid",
    "kind": "Card",
    "era": "1940",
    "blurb": "Twenty-eight cards in a pyramid, cleared in pairs that add to thirteen.",
    "goal": "Only uncovered cards can be taken. Clear pairs worth thirteen, with kings going alone. The stock gives one card at a time; clear the pyramid before it locks up.",
    "controls": [
      "Click a card, then its partner",
      "Kings clear on their own",
      "Click the stock to draw"
    ],
    "scoreLabel": "Cleared",
    "bestLabel": "Most cleared",
    "lowerIsBetter": false,
    "unit": ""
  },
  {
    "id": "freecell",
    "no": "95",
    "title": "FreeCell",
    "kind": "Card",
    "era": "1968",
    "blurb": "Every card face up, four free cells, and one order that never changes.",
    "goal": "Build each column down in alternating colours and send aces home. Four free cells hold spare cards. Shift a run of up to five, and use undo when a plan goes wrong. Every deal shipped here has already been proved winnable, so a stuck position is yours to undo out of. Fewer moves is better.",
    "controls": [
      "Click a card, then a destination",
      "Four free cells park single cards",
      "Send home clears what is ready"
    ],
    "scoreLabel": "Moves",
    "bestLabel": "Fewest moves",
    "lowerIsBetter": true,
    "unit": ""
  },
];
