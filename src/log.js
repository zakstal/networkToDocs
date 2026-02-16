const multiChar = (char, quantity) => {
  if (!quantity || quantity === 0) {
    return "";
  }
  let final = "";
  for (var i = 0; i < quantity; i++) {
    final = final + char;
  }

  return final;
};

const log = (dataOrArr, indent = 0, columnWidth = 20, onlyOutput) => {
  const data = Array.isArray(dataOrArr) ? dataOrArr : [dataOrArr];
  const stringData = data.map((str) => {
    const strLength = String(str).length;
    const spaceWithOtherColumn = columnWidth - strLength;
    return `${str}${multiChar(" ", spaceWithOtherColumn)}`;
  });
  const text = [multiChar("\t", indent), ...stringData].join("") + (onlyOutput ? "" : "\n");

  if (onlyOutput) {
    return text
  }

  console.log(text);
};

export default log;
