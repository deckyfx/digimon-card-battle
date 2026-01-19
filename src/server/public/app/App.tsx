import { BrowserRouter, Routes, Route } from "react-router-dom";

import Home from "@react-app/pages/Home";

function App() {
  return (
    <BrowserRouter basename="/game">
      <Routes>
        <Route path="/" element={<Home />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
