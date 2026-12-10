import deckyPlugin from "@decky/rollup";

export default deckyPlugin({
  output: {
    format: "iife",
    name: "DFL_Plugin"
  }
});
