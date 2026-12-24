import "fake-indexeddb/auto";
import { afterEach } from "vitest";
import { cleanup } from "@testing-library/react";
import { DEFAULT_LANGUAGE, languageStore } from "../src/i18n";

afterEach(() => {
  cleanup();
  localStorage.clear();
  languageStore.setState({ lang: DEFAULT_LANGUAGE });
});
HTMLDialogElement.prototype.showModal = function () {
  this.setAttribute("open", "");
};
HTMLDialogElement.prototype.close = function () {
  this.removeAttribute("open");
};
