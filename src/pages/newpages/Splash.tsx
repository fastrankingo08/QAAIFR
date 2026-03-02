import { splash, splashform } from "../../assets/assets";
import { useNavigate } from "react-router-dom";

const Splash = () => {
  const navigate = useNavigate();

  return (
    <div
      className="
        h-screen w-full
        bg-[#F7F9FC]
        bg-cover bg-center
        flex justify-center items-center
        px-4 sm:px-6 lg:px-12 lg:pt-10
      "
      style={{ backgroundImage: `url(${splash})` }}
    >
      <div
        className="
          w-full max-w-[1200px] mx-auto
          flex flex-col items-center text-center
          justify-between
          lg:h-full
        "
      >
        <div>
          <h1
            className="
              text-white font-[500]
              text-[32px]
              sm:text-[48px]
              md:text-[64px]
              lg:text-[84px]
              leading-tight
            "
          >
            Finally, a Smarter CRM
          </h1>

          <p
            className="
              text-white font-medium
              text-[14px]
              sm:text-[18px]
              md:text-[20px]
              lg:text-[24px]
              mt-3 sm:mt-5
              max-w-[850px]
              leading-relaxed
              mx-auto
            "
          >
            The CRM that works the way you do — easy to use, fully
            <br className="hidden sm:block" />
            customizable, and enhanced by AI intelligence.
          </p>

          <button
            onClick={() => navigate("/login")}
            className="
              bg-white text-[#202020] font-semibold
              rounded-full
              px-6 py-2
              sm:px-10 sm:py-3
              text-[14px]
              sm:text-[18px]
              mt-6 sm:mt-10 mb-5 sm:mb-0
              hover:bg-gray-200 transition
            "
          >
           Start
          </button>
        </div>

        <img
          src={splashform}
          alt="Splash Form"
          className="
            w-full
            object-contain
          "
        />
      </div>
    </div>
  );
};

export default Splash;

