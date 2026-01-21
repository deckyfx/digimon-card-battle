import { createBrowserRouter, RouterProvider } from "react-router-dom";

import Home from "./pages/HomePublic";
import SignIn from "./pages/SignIn";
import SignUp from "./pages/SignUp";

/**
 * Data router configuration
 * Using new React Router v6.4+ data APIs
 */
const router = createBrowserRouter([
  {
    path: "/",
    element: <Home />,
  },
  {
    path: "/signin",
    element: <SignIn />,
  },
  {
    path: "/signup",
    element: <SignUp />,
  },
], {
  basename: "/u"
});

function App() {
  return <RouterProvider router={router} />;
}

export default App;
