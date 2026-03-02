import { loginbg } from "../../assets/assets";

const Registration = () => {
  return (
    <div
      className="
        min-h-screen w-full
        bg-[#F7F9FC]
        bg-cover bg-center
        flex justify-center items-center
        px-4 sm:px-6 md:px-10
      "
      style={{
        backgroundImage: `url(${loginbg})`,
        backgroundSize: "100% 100%",
      }}
    >
      <div className="w-full max-w-[1200px] text-center">
        <h1
          className="
            font-semibold
            text-[28px] sm:text-[42px] md:text-[56px] lg:text-[74px] xl:text-[84px]
            leading-tight text-black
          "
        >
          Tell us about yourself
        </h1>

        <h2
          className="
            mt-3 sm:mt-4
            text-[14px] sm:text-[16px] md:text-[18px] lg:text-[20px]
            leading-relaxed text-gray-800
          "
        >
          A unified workspace where individuals and teams collaborate seamlessly,
          <br className="hidden sm:block" />
          supported by AI for accuracy and quality throughout.
        </h2>

        <div
          className="
            bg-white
            py-6 sm:py-8 md:py-10
            px-5 sm:px-8 md:px-10
            rounded-2xl shadow-lg
            max-w-[480px] w-full mx-auto
            mt-8 sm:mt-12
          "
        >
          <div className="w-full flex justify-center items-center">
            <div className="w-full">
              <h2
                className="
                  text-[18px] sm:text-[20px] md:text-[22px]
                  font-medium mb-5 text-left
                "
              >
                Personal Detail
              </h2>

              <form className="space-y-5 text-left">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-[14px] sm:text-[16px] font-medium">
                      First Name<span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      className="
                        w-full border border-[#E2E8F0] rounded-[8px]
                        px-3 py-2 mt-1
                        focus:outline-none focus:ring-2 focus:ring-[#2C71F6]
                      "
                    />
                  </div>

                  <div>
                    <label className="text-[14px] sm:text-[16px] font-medium">
                      Last Name<span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      className="
                        w-full border border-[#E2E8F0] rounded-[8px]
                        px-3 py-2 mt-1
                        focus:outline-none focus:ring-2 focus:ring-[#2C71F6]
                      "
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-[14px] sm:text-[16px] font-medium">Admin</label>
                    <input
                      type="text"
                      className="
                        w-full border border-[#E2E8F0] rounded-[8px]
                        px-3 py-2 mt-1
                        focus:outline-none focus:ring-2 focus:ring-[#2C71F6]
                      "
                    />
                  </div>

                  <div>
                    <label className="text-[14px] sm:text-[16px] font-medium">Team member</label>
                    <input
                      type="text"
                      className="
                        w-full border border-[#E2E8F0] rounded-[8px]
                        px-3 py-2 mt-1
                        focus:outline-none focus:ring-2 focus:ring-[#2C71F6]
                      "
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[14px] sm:text-[16px] font-medium">
                    Type Your Workspace Name<span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    className="
                      w-full border border-[#E2E8F0] rounded-[8px]
                      px-3 py-2 mt-1
                      focus:outline-none focus:ring-2 focus:ring-[#2C71F6]
                    "
                  />
                </div>

                <button
                  type="button"
                  className="
                    w-full bg-[#2C71F6] text-white
                    py-3 sm:py-3.5
                    rounded-lg mt-2
                    text-[15px] sm:text-[17px] md:text-[18px]
                    font-semibold
                    hover:bg-blue-700 transition
                  "
                >
                  Next
                </button>

                <div className="flex justify-center mt-4 space-x-2">
                  <div className="w-2 h-2 bg-blue-600 rounded-full"></div>
                  <div className="w-2 h-2 bg-gray-300 rounded-full"></div>
                  <div className="w-2 h-2 bg-gray-300 rounded-full"></div>
                </div>
              </form>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Registration;

