// Haunted on purpose: ReactDOM.render was deprecated in React 18 and removed in React 19.
// Graft's Stage 2 flags this line with the `react/dom-render` rule.
import React from "react";
import ReactDOM from "react-dom";
import { App } from "./App";

ReactDOM.render(<App />, document.getElementById("root"));
