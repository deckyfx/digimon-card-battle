import { useState } from "react";
import { Link } from "react-router-dom";
import { Eden } from "@react-app/lib/api";
import { tryEdenApi } from "@utils/tryEdenApi";

function SignIn() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const [data, error] = await tryEdenApi(() =>
      Eden.api.auth.signin.post({
        username,
        password,
      })
    );

    if (error) {
      alert(`Signin failed: ${error.message}`);
      return;
    }

    console.log("Signin response:", data);

    if (data.success) {
      // Redirect to game after successful signin
      // Note: Must use window.location because we're navigating from /u to /game
      // which are two different React apps (AppPublic vs App)
      window.location.href = "/game";
    } else {
      alert(data.message || "Signin failed");
    }
  };

  return (
    <main className="min-h-screen flex items-center justify-center bg-base-200 p-4">
      <div className="card w-full max-w-md bg-base-100 shadow-xl">
        <div className="card-body">
          <h1 className="card-title text-3xl font-bold justify-center mb-6">
            <i className="fa-solid fa-right-to-bracket"></i>
            Sign In
          </h1>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="form-control">
              <label className="label">
                <span className="label-text">Username</span>
              </label>
              <input
                type="text"
                placeholder="Enter your username"
                className="input input-bordered w-full"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
              />
            </div>

            <div className="form-control">
              <label className="label">
                <span className="label-text">Password</span>
              </label>
              <input
                type="password"
                placeholder="Enter your password"
                className="input input-bordered w-full"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>

            <div className="form-control mt-6">
              <button type="submit" className="btn btn-primary w-full">
                <i className="fa-solid fa-right-to-bracket mr-2"></i>
                Sign In
              </button>
            </div>
          </form>

          <div className="divider">OR</div>

          <p className="text-center">
            Don't have an account?{" "}
            <Link to="/signup" className="link link-primary">
              Sign Up
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
}

export default SignIn;
