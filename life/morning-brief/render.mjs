import { writePdf, PDF_PAGE } from "./pdf.mjs";
import { renderStyled } from "./styled.mjs";
import { fillSuggestedTimes } from "./todos.mjs";

export function renderBrief(path, model) {
  const filled = fillSuggestedTimes(model);
  if ((filled?.renderer ?? PLAIN) === STYLED) {
    renderStyled(path, filled);
    return;
  }
  writePdf(path, paginate(sheetLines(filled)));
}

function sheetLines(model) {
  return [
    `Morning brief ${model.date}`,
    weatherLine(model.weather),
    "Calendar",
    ...eventLines(model),
    "To-dos",
    ...todoLines(model.todos),
  ];
}

function weatherLine(weather) {
  return weather?.summary ?? "Weather unavailable: missing coordinates";
}

function eventLines(model) {
  if (model.calendarMissing) return ["Calendar unavailable"];
  if (!model.events?.length) return ["(none)"];
  return model.events.map(formatEvent);
}

function formatEvent(event) {
  const time = event.allday ? "all day" : event.time || "";
  const place = event.place ? ` ${event.place}` : "";
  return `${time} ${event.title}${place}`.trim();
}

function todoLines(todos) {
  if (!todos?.length) return ["(none)"];
  return todos.map(formatTodo);
}

function formatTodo(todo) {
  return `- ${todo.suggested_time || "anytime"} ${todo.text}`;
}

function paginate(lines) {
  const cap = linesPerPage();
  const pages = [];
  for (let i = 0; i < lines.length; i += cap) pages.push(lines.slice(i, i + cap));
  return pages.length ? pages : [[""]];
}

function linesPerPage() {
  return Math.floor((PDF_PAGE.PAGE_H - 2 * PDF_PAGE.MARGIN) / PDF_PAGE.LINE_H);
}

const PLAIN = "plain";
const STYLED = "styled";
