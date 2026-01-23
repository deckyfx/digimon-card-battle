import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Eden } from "@react-app/lib/api";
import { tryEdenApi } from "@utils/tryEdenApi";

function SignUp() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const [data, error] = await tryEdenApi(() =>
      Eden.api.auth.signup.post({
        username,
        password,
      })
    );

    if (error) {
      alert(`Signup failed: ${error.message}`);
      return;
    }

    console.log("Signup response:", data);

    if (data.success) {
      // Redirect to signin after successful signup using React Router
      navigate("/signin", { replace: true });
    } else {
      alert(data.message || "Signup failed");
    }
  };

  return (
    <main className="min-h-screen flex items-center justify-center bg-base-200 p-4">
      <div className="card w-full max-w-md bg-base-100 shadow-xl">
        <div className="card-body">
          <h1 className="card-title text-3xl font-bold justify-center mb-6">
            <i className="fa-solid fa-user-plus"></i>
            Sign Up
          </h1>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="form-control">
              <label className="label">
                <span className="label-text">Username</span>
              </label>
              <input
                type="text"
                placeholder="Choose a username"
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
                placeholder="Choose a password"
                className="input input-bordered w-full"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>

            <div className="form-control mt-6">
              <button type="submit" className="btn btn-secondary w-full">
                <i className="fa-solid fa-user-plus mr-2"></i>
                Create Account
              </button>
            </div>
          </form>

          <div className="divider">OR</div>

          <p className="text-center">
            Already have an account?{" "}
            <Link to="/signin" className="link link-primary">
              Sign In
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
}

export default SignUp;
