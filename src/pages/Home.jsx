import { useState, useEffect, Fragment } from "react";
import { Link } from "react-router-dom";
import "./Home.css";
import logo from "../assets/images_cropped.jpg";

function getShift() {
  const h = new Date().getHours();

  if (h >= 7 && h < 15) return "A";
  if (h >= 15 && h < 23) return "B";

  return "C";
}

const shiftTimes = {
  A: "07:00–15:00",
  B: "15:00–23:00",
  C: "23:00–07:00",
};

const sections = [
  { name: "Receiver Sample", path: "/receiver-sample" },

  { name: "Caustic Register CSY", path: "/caustic-register-csy" },

  { name: "Caustic Register TC", path: "/caustic-register-tc" },

  { name: "Spinning Register TC", path: "/spinning-register-tc" },

  { name: "CSY Register", path: "/csy-register" },

  { name: "Shift Report TC", path: "/shift-report-tc" },

  { name: "SpinBath Register", path: "/spinbath-register" },

  { name: "Viscose Register", path: "/viscose-register" },

  { name: "Auxiliary Register", path: "/auxiliary-register" },
];

export default function Home() {
  const [time, setTime] = useState(new Date());

  useEffect(() => {
    const t = setInterval(() => {
      setTime(new Date());
    }, 1000);

    return () => clearInterval(t);
  }, []);

  const shift = getShift();

  return (
    <div className="abg-dashboard">

      <header className="abg-topbar">

        <div className="abg-topbar-inner">

          <div className="abg-logo-slot">

            <img src={logo} alt="Logo" />

          </div>

          <div className="abg-divider"></div>

          <div className="abg-brand">

            <div className="abg-brand-title">
              GRASIM INDUSTRIES LIMITED
            </div>

            <div className="abg-brand-sub">
              Aditya Birla Group · Unit : Century Rayon Shahad
            </div>

            <div className="abg-brand-sub">
              Tyre Cord Plant Chemical Lab
            </div>

          </div>

          <div className="abg-clock">

            <div className="abg-time">

              {time.toLocaleTimeString("en-IN", {
                hour: "2-digit",
                minute: "2-digit",
                hour12: false,
              })}

            </div>

            <div className="abg-date">

              {time.toLocaleDateString("en-IN", {
                day: "2-digit",
                month: "short",
                year: "numeric",
              })}

            </div>

          </div>

        </div>

      </header>

      <div className="abg-shiftbar">

        <div className="abg-shiftbar-inner">

          {["A", "B", "C"].map((s, i) => (

            <Fragment key={s}>

              {i > 0 && <span className="abg-sep">|</span>}

              <div
                className={`abg-shift ${
                  shift === s ? "active" : ""
                }`}
              >

                Shift {s}

                <span>{shiftTimes[s]}</span>

              </div>

            </Fragment>

          ))}

          <div className="abg-active">

            Active: Shift {shift}

          </div>

        </div>

      </div>

      <main className="abg-content">

        <h1 className="abg-heading">

          Quality Control Dashboard

        </h1>

        <p className="abg-subheading">

          Select a register to log a sample or review reports.

        </p>

        <div className="abg-small-title">

          REGISTERS & MODULES

        </div>

        <div className="abg-grid">

          {sections.map((s) => (

            <Link
              to={s.path}
              key={s.name}
              className="abg-card-link"
            >

              <div className="abg-card">

                <div className="abg-strip"></div>

                <div className="abg-card-title">

                  {s.name}

                </div>

                <div className="abg-card-open">

                  Open →

                </div>

              </div>

            </Link>

          ))}

        </div>

      </main>

    </div>
  );
}