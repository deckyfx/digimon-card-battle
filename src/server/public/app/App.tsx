import { BrowserRouter, Routes, Route } from "react-router-dom";

import Home from "@react-app/pages/Home";
import SignUp from "@react-app/pages/SignUp";
import SignIn from "@react-app/pages/SignIn";

function App() {
  return (
    <BrowserRouter basename="/game">
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/signup" element={<SignUp />} />
        <Route path="/signin" element={<SignIn />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
