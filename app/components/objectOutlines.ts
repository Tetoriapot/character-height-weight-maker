// Single-colour paths. The openings are transparent even when exporting a PNG.
const door = `
  M0 0H92V4H90V200H83V6H9V200H2V4H0Z
  M12 9H80V200H12Z
  M20 32Q26 20 44 19V49H20Z M48 19Q66 20 72 32V49H48Z
  M20 53H44V88H20Z M48 53H72V88H48Z
  M71 106a4.2 4.2 0 1 1-4 5.5H56a1.5 1.5 0 0 1 0-3H67Q68 106 71 106Z
  M69.5 118a1.5 1.5 0 1 1 3 0v3h-3Z
  M20 128H72V188H20Z M23 131H69V185H23Z
`;

// Each row cuts out a display window around the profiles of cans and bottles.
const drinks = {
  can: "v-12l.7-1v-1h5.6v1l.7 1v12",
  bottle: "v-12q0-1.6 2-3v-2h-.4v-2h3.8v2h-.4v2q2 1.4 2 3v12",
  small: "v-9l2-2v-2h-.5v-1.5h4v1.5h-.5v2l2 2v9",
};

function shelf(y: number, products: (keyof typeof drinks)[]) {
  const items = products.map((item) => `h4${drinks[item]}`).join("");
  const buttons = products.map((_, i) => `M${12 + i * 11} ${y + 24}h5v2h-5Z`).join("");
  return `M7 ${y}v21${items}h4v-21Z${buttons}`;
}

const vending = `
  M0 4Q0 0 4 0H102Q106 0 106 4V174H101V183H87V178H19V183H5V174H0Z
  ${shelf(8, ["bottle", "bottle", "can", "can", "small", "bottle", "bottle", "bottle"])}
  ${shelf(38, ["can", "small", "small", "can", "can", "can", "bottle", "bottle"])}
  ${shelf(68, ["bottle", "can", "can", "can", "small", "small", "can", "can"])}
  M64 102H83V110H64Z M93 101a5 5 0 0 1 0 10a5 5 0 0 1 0-10Z M92 103H94V109H92Z
  M66 118H80V121H66Z M87 116H97V129H87Z
  M9 140Q9 137 12 137H76Q79 137 79 140L77 155H11Z
  M14 141H74L73 149H15Z
  M85 153H98V155H85Z M85 158H98V160H85Z M85 163H98V165H85Z
`;

// Front view of a tall kei car, including mirrors, wheel contact and headrests.
const keiCar = `
  M92 0C114 0 137 1 145 3Q152 5 154 14L163 65L168 62V57
  Q168 52 177 52Q184 52 184 59V64Q184 69 172 69L163 73
  Q166 78 166 87V115L168 121V140Q168 144 164 145V161Q164 165 160 165H147
  Q143 165 143 161V149H41V161Q41 165 37 165H24Q20 165 20 161V145
  Q16 144 16 140V121L18 115V87Q18 78 21 73L12 69Q0 69 0 64V59
  Q0 52 7 52Q16 52 16 57V62L21 65L30 14Q32 5 39 3Q47 1 92 0Z
  M90 10L90 14H83Q81 14 81 16V20H103V16Q103 14 101 14H94V10
  Q124 10 143 13Q146 14 147 19L154 66L143 65Q140 60 132 59L132 56
  Q135 56 135 53V47Q135 42 130 42H118Q113 42 113 47V53Q113 56 116 56V59
  Q108 59 105 64H79Q76 59 68 59V56Q71 56 71 53V47Q71 42 66 42H54
  Q49 42 49 47V53Q49 56 52 56V59Q44 60 41 65L30 66L37 19Q38 14 41 13Q60 10 90 10Z
  M27 87Q27 83 32 83L53 86Q57 87 57 92V103L34 105Q27 105 27 98Z
  M157 87Q157 83 152 83L131 86Q127 87 127 92V103L150 105Q157 105 157 98Z
  M64 91H120V94H64Z M64 99H120V102H64Z
  M48 119H70V134H44Z M114 119H136L140 134H114Z M76 118H108V135H76Z
  M33 123a4 4 0 0 1 0 8a4 4 0 0 1 0-8Z M151 123a4 4 0 0 1 0 8a4 4 0 0 1 0-8Z
`;

// Width and height are local drawing units, not the reference heights in comparisons.json.
export const objectOutlines: Partial<Record<string, { width: number; height: number; path: string }>> = {
  door: { width: 92, height: 200, path: door },
  vending: { width: 106, height: 183, path: vending },
  keiCar: { width: 184, height: 165, path: keiCar },
};
