// Convert questions.xlsx -> questions.json
const XLSX = require('xlsx');
const fs = require('fs');

try {
  const wb = XLSX.readFile('questions.xlsx');
  const sheet = wb.Sheets[wb.SheetNames[0]];
  const data = XLSX.utils.sheet_to_json(sheet);
  fs.writeFileSync('questions.json', JSON.stringify(data, null, 2));
  console.log("Converted questions.xlsx -> questions.json with", data.length, "questions");
} catch (e) {
  console.error("Error:", e);
}
