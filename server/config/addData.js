//import Firebase Authentication and Firestore functions
import { getAuth, signInWithEmailAndPassword } from "firebase/auth";
import { db } from "./firebase.js";
import { collection, doc, getDoc, setDoc } from "firebase/firestore";

//Initialize Firebase Authentication
const auth = getAuth();

//Async function to log in and add data to Firestore
const loginAndAddData = async () => {
  try {
    //Authenticate user using Firebase Authentication
    await signInWithEmailAndPassword(auth, process.env.SEED_EMAIL, process.env.SEED_PASSWORD);
    console.log("User authenticated! Adding data...");

    // Definethe data structure: states, cities, and contacts
    const statesData = [
      {
        stateId: "selangor",
        stateName: "Selangor",
        cities: [
          {
            cityId: "Shah Alam",
            cityName: "Shah Alam",
            contacts: [
              // Medical Services
              {
                name: "Shah Alam Hospital",
                phone: "03-5526 3000",
                category: "medical-services",
              },
              {
                name: "KPJ Selangor Specialist Hospital",
                phone: "03-5543 1111",
                category: "medical-services",
              },
              // Disaster Responses
              {
                name: "Shah Alam Fire Station",
                phone: "03-7847 9444",
                category: "disaster-responses",
              },
              // Infrastructure Services
              {
                name: "Syarikat Air Selangor",
                phone: "15300",
                category: "infrastructure-services",
              },
            ],
          },
          {
            cityId: "Petaling Jaya",
            cityName: "Petaling Jaya",
            contacts: [
              // Medical Services
              {
                name: "Sunway Medical Centre",
                phone: "03-7491 9191",
                category: "medical-services",
              },
              {
                name: "Assunta Hospital",
                phone: "03-7872 3000",
                category: "medical-services",
              },
              // Disaster Responses
              {
                name: "Petaling Jaya Fire Station",
                phone: "03-7956 9444",
                category: "disaster-responses",
              },
              // Infrastructure Services
              {
                name: "Tenaga Nasional Berhad PJ",
                phone: "15454",
                category: "infrastructure-services",
              },
            ],
          },
        ],
      },
      {
        stateId: "johor",
        stateName: "Johor",
        cities: [
          {
            cityId: "Johor Bahru",
            cityName: "Johor Bahru",
            contacts: [
              // Medical Services
              {
                name: "Sultanah Aminah Hospital",
                phone: "07-225 7000",
                category: "medical-services",
              },
              {
                name: "Gleneagles Hospital Johor",
                phone: "07-560 1000",
                category: "medical-services",
              },
              // Disaster Responses
              {
                name: "Johor Bahru Fire Station",
                phone: "07-221 9444",
                category: "disaster-responses",
              },
              // Infrastructure Services
              {
                name: "Syarikat Air Johor",
                phone: "1800-88-7474",
                category: "infrastructure-services",
              },
            ],
          },
          {
            cityId: "Batu Pahat",
            cityName: "Batu Pahat",
            contacts: [
              // Medical Services
              {
                name: "Hospital Sultanah Nora Ismail",
                phone: "07-432 7000",
                category: "medical-services",
              },
              {
                name: "Pantai Hospital Batu Pahat",
                phone: "07-433 8811",
                category: "medical-services",
              },
              // Disaster Responses
              {
                name: "Batu Pahat Fire Station",
                phone: "07-434 9444",
                category: "disaster-responses",
              },
              // Infrastructure Services
              {
                name: "Majlis Perbandaran Batu Pahat",
                phone: "07-434 1111",
                category: "infrastructure-services",
              },
            ],
          },
        ],
      },
      {
        stateId: "kedah",
        stateName: "Kedah",
        cities: [
          {
            cityId: "Alor Setar",
            cityName: "Alor Setar",
            contacts: [
              // Medical Services
              {
                name: "KPJ Kedah Medical Centre",
                phone: "04-730 8878",
                category: "medical-services",
              },
              // Disaster Responses
              {
                name: "Alor Setar Fire and Rescue Station",
                phone: "04-733 9444",
                category: "disaster-responses",
              },
            ],
          },
          {
            cityId: "Kulim",
            cityName: "Kulim",
            contacts: [
              // Medical Services
              {
                name: "Hospital Kulim",
                phone: "04-427 0333",
                category: "medical-services",
              },
              {
                name: "Pantai Hospital Kulim",
                phone: "04-490 8888",
                category: "medical-services",
              },
              // Disaster Responses
              {
                name: "Kulim Fire and Rescue Station",
                phone: "04-490 9444",
                category: "disaster-responses",
              },
              // Infrastructure Services
              {
                name: "Majlis Perbandaran Kulim",
                phone: "04-495 6123",
                category: "infrastructure-services",
              },
            ],
          },
          {
            cityId: "Sungai Petani",
            cityName: "Sungai Petani",
            contacts: [
              // Medical Services
              {
                name: "Hospital Sultan Abdul Halim",
                phone: "04-445 4333",
                category: "medical-services",
              },
              {
                name: "Metro Specialist Hospital",
                phone: "04-423 8888",
                category: "medical-services",
              },
              // Disaster Responses
              {
                name: "Sungai Petani Fire and Rescue Station",
                phone: "04-421 9444",
                category: "disaster-responses",
              },
              // Infrastructure Services
              {
                name: "Tenaga Nasional Berhad Sungai Petani",
                phone: "15454",
                category: "infrastructure-services",
              },
            ],
          },
        ],
      },
      {
        stateId: "kelantan",
        stateName: "Kelantan",
        cities: [
          {
            cityId: "Kota Bharu",
            cityName: "Kota Bharu",
            contacts: [
              // Medical Services
              {
                name: "Kota Bharu Hospital",
                phone: "07-225 7000",
                category: "medical-services",
              },
              {
                name: "Gleneagles Hospital Kota Bharu",
                phone: "07-560 1000",
                category: "medical-services",
              },
              // Disaster Responses
              {
                name: "Kota Bharu Fire Station",
                phone: "07-221 9444",
                category: "disaster-responses",
              },
              // Infrastructure Services
              {
                name: "Syarikat Air Kota Bharu",
                phone: "1800-88-7474",
                category: "infrastructure-services",
              },
            ],
          },
          {
            cityId: "Gua Musang",
            cityName: "Gua Musang",
            contacts: [
              // Medical Services
              {
                name: "Pantai Hospital Gua Musang",
                phone: "07-433 8811",
                category: "medical-services",
              },
              // Disaster Responses
              {
                name: "Gua Musang Fire Station",
                phone: "07-434 9444",
                category: "disaster-responses",
              },
              // Infrastructure Services
              {
                name: "Majlis Perbandaran Gua Musang",
                phone: "07-434 1111",
                category: "infrastructure-services",
              },
            ],
          },
          {
            cityId: "Pasir Mas",
            cityName: "Pasir Mas",
            contacts: [
              // Medical Services
              {
                name: "Pantai Hospital Pasir Mas",
                phone: "07-433 8811",
                category: "medical-services",
              },
              {
                name: "Hospital Sultanah Pasir Mas",
                phone: "07-433 8811",
                category: "medical-services",
              },
              // Disaster Responses
              {
                name: "Pasir Mas Fire Station",
                phone: "07-434 9444",
                category: "disaster-responses",
              },
              // Infrastructure Services
              {
                name: "Majlis Perbandaran Pasir Mas",
                phone: "07-434 1111",
                category: "infrastructure-services",
              },
            ],
          },
        ],
      },
      {
        stateId: "malacca",
        stateName: "Malacca",
        cities: [
          {
            cityId: "Alor Gajah",
            cityName: "Alor Gajah",
            contacts: [
              // Medical Services
              {
                name: "Hospital Alor Gajah",
                phone: "06-556 2333",
                category: "medical-services",
              },
              {
                name: "Pantai Hospital Ayer Keroh",
                phone: "06-231 9999",
                category: "medical-services",
              },
              // Disaster Responses
              {
                name: "Alor Gajah Fire and Rescue Station",
                phone: "06-556 9444",
                category: "disaster-responses",
              },
              // Infrastructure Services
              {
                name: "Syarikat Air Melaka Berhad (SAMB)",
                phone: "06-282 1111",
                category: "infrastructure-services",
              },
            ],
          },
          {
            cityId: "Jasin",
            cityName: "Jasin",
            contacts: [
              // Medical Services
              {
                name: "Hospital Jasin",
                phone: "06-529 2333",
                category: "medical-services",
              },
              {
                name: "Klinik Kesihatan Jasin",
                phone: "06-529 1234",
                category: "medical-services",
              },
              // Disaster Responses
              {
                name: "Jasin Fire and Rescue Station",
                phone: "06-529 9444",
                category: "disaster-responses",
              },
              // Infrastructure Services
              {
                name: "Majlis Perbandaran Jasin",
                phone: "06-529 4321",
                category: "infrastructure-services",
              },
            ],
          },
          {
            cityId: "Masjid Tanah",
            cityName: "Masjid Tanah",
            contacts: [
              // Medical Services
              {
                name: "Klinik Kesihatan Masjid Tanah",
                phone: "06-384 1234",
                category: "medical-services",
              },
              {
                name: "Mahkota Medical Centre",
                phone: "06-285 2999",
                category: "medical-services",
              },
              // Disaster Responses
              {
                name: "Masjid Tanah Fire and Rescue Station",
                phone: "06-384 9444",
                category: "disaster-responses",
              },
              // Infrastructure Services
              {
                name: "Tenaga Nasional Berhad Malacca",
                phone: "15454",
                category: "infrastructure-services",
              },
            ],
          },
        ],
      },
      {
        stateId: "pahang",
        stateName: "Pahang",
        cities: [
          {
            cityId: "Kuantan",
            cityName: "Kuantan",
            contacts: [
              // Medical Services
              {
                name: "Hospital Tengku Ampuan Afzan",
                phone: "09-513 3333",
                category: "medical-services",
              },
              {
                name: "KPJ Pahang Specialist Hospital",
                phone: "09-516 0000",
                category: "medical-services",
              },
              // Disaster Responses
              {
                name: "Kuantan Fire and Rescue Station",
                phone: "09-513 9444",
                category: "disaster-responses",
              },
              // Infrastructure Services
              {
                name: "Pengurusan Air Pahang Berhad (PAIP)",
                phone: "09-515 9000",
                category: "infrastructure-services",
              },
            ],
          },
          {
            cityId: "Temerloh",
            cityName: "Temerloh",
            contacts: [
              // Medical Services
              {
                name: "Hospital Sultan Haji Ahmad Shah",
                phone: "09-296 2333",
                category: "medical-services",
              },
              {
                name: "Klinik Kesihatan Temerloh",
                phone: "09-296 1234",
                category: "medical-services",
              },
              // Disaster Responses
              {
                name: "Temerloh Fire and Rescue Station",
                phone: "09-296 9444",
                category: "disaster-responses",
              },
              // Infrastructure Services
              {
                name: "Majlis Perbandaran Temerloh",
                phone: "09-296 4321",
                category: "infrastructure-services",
              },
            ],
          },
          {
            cityId: "Cameron Highlands",
            cityName: "Cameron Highlands",
            contacts: [
              // Medical Services
              {
                name: "Hospital Sultanah Hajjah Kalsom",
                phone: "05-491 1966",
                category: "medical-services",
              },
              {
                name: "Klinik Kesihatan Brinchang",
                phone: "05-491 1234",
                category: "medical-services",
              },
              // Disaster Responses
              {
                name: "Cameron Highlands Fire and Rescue Station",
                phone: "05-491 9444",
                category: "disaster-responses",
              },
              // Infrastructure Services
              {
                name: "Tenaga Nasional Berhad Cameron Highlands",
                phone: "15454",
                category: "infrastructure-services",
              },
            ],
          },
        ],
      },
      {
        stateId: "penang",
        stateName: "Penang",
        cities: [
          {
            cityId: "George Town",
            cityName: "George Town",
            contacts: [
              // Medical Services
              {
                name: "Penang General Hospital",
                phone: "04-222 5333",
                category: "medical-services",
              },
              {
                name: "Gleneagles Penang",
                phone: "04-222 9111",
                category: "medical-services",
              },
              // Disaster Responses
              {
                name: "George Town Fire and Rescue Station",
                phone: "04-261 9444",
                category: "disaster-responses",
              },
              // Infrastructure Services
              {
                name: "Perbadanan Bekalan Air Pulau Pinang (PBAPP)",
                phone: "04-509 6509",
                category: "infrastructure-services",
              },
            ],
          },
          {
            cityId: "Bayan Lepas",
            cityName: "Bayan Lepas",
            contacts: [
              // Medical Services
              {
                name: "Pantai Hospital Penang",
                phone: "04-643 3888",
                category: "medical-services",
              },
              {
                name: "Klinik Kesihatan Bayan Lepas",
                phone: "04-643 1234",
                category: "medical-services",
              },
              // Disaster Responses
              {
                name: "Bayan Lepas Fire and Rescue Station",
                phone: "04-643 9444",
                category: "disaster-responses",
              },
              // Infrastructure Services
              {
                name: "Majlis Bandaraya Pulau Pinang (MBPP)",
                phone: "04-259 2020",
                category: "infrastructure-services",
              },
            ],
          },
          {
            cityId: "Nibong Tebal",
            cityName: "Nibong Tebal",
            contacts: [
              // Medical Services
              {
                name: "Hospital Sungai Bakap",
                phone: "04-582 4333",
                category: "medical-services",
              },
              {
                name: "Klinik Kesihatan Nibong Tebal",
                phone: "04-593 1234",
                category: "medical-services",
              },
              // Disaster Responses
              {
                name: "Nibong Tebal Fire and Rescue Station",
                phone: "04-593 9444",
                category: "disaster-responses",
              },
              // Infrastructure Services
              {
                name: "Tenaga Nasional Berhad Penang",
                phone: "15454",
                category: "infrastructure-services",
              },
            ],
          },
        ],
      },
      {
        stateId: "perak",
        stateName: "Perak",
        cities: [
          {
            cityId: "Ipoh",
            cityName: "Ipoh",
            contacts: [
              // Medical Services
              {
                name: "Hospital Tuanku Fauziah",
                phone: "04-973 8000",
                category: "medical-services",
              },
              {
                name: "KPJ Ipoh Specialist Hospital",
                phone: "05-240 8888",
                category: "medical-services",
              },
              // Disaster Responses
              {
                name: "Ipoh Fire and Rescue Department",
                phone: "05-254 4444",
                category: "disaster-responses",
              },
              {
                name: "Perak Civil Defence Force",
                phone: "05-255 9911",
                category: "disaster-responses",
              },
              // Infrastructure Services
              {
                name: "Perak Water Board",
                phone: "05-506 1111",
                category: "infrastructure-services",
              },
              {
                name: "TNB Ipoh Emergency",
                phone: "05-242 1212",
                category: "infrastructure-services",
              },
              {
                name: "Ipoh City Council",
                phone: "05-208 3333",
                category: "infrastructure-services",
              },
            ],
          },
          {
            cityId: "Taiping",
            cityName: "Taiping",
            contacts: [
              // Medical Services
              {
                name: "Pantai Hospital Ipoh",
                phone: "05-540 5555",
                category: "medical-services",
              },
              {
                name: "Taiping Hospital",
                phone: "05-808 3333",
                category: "medical-services",
              },

              // Disaster Responses
              {
                name: "Taiping Flood Relief Center",
                phone: "05-806 1199",
                category: "disaster-responses",
              },
              // Infrastructure Services
              {
                name: "Taiping Public Works Department",
                phone: "05-807 4444",
                category: "infrastructure-services",
              },
            ],
          },
          {
            cityId: "Kuala Kangsar",
            cityName: "Kuala Kangsar",
            contacts: [
              // Medical Services
              {
                name: "Kuala Kangsar District Hospital",
                phone: "05-776 5000",
                category: "medical-services",
              },
              // Disaster Responses
              {
                name: "Kuala Kangsar Emergency Services",
                phone: "05-778 1122",
                category: "disaster-responses",
              },
              {
                name: "Perak State Disaster Management",
                phone: "05-240 1199",
                category: "disaster-responses",
              },
              // Infrastructure Services
              {
                name: "Kuala Kangsar Municipal Services",
                phone: "05-777 5555",
                category: "infrastructure-services",
              },
            ],
          },
        ],
      },
      {
        stateId: "perlis",
        stateName: "Perlis",
        cities: [
          {
            cityId: "Kangar",
            cityName: "Kangar",
            contacts: [
              // Medical Services
              {
                name: "Hospital Fauziah",
                phone: "04-976 3333",
                category: "medical-services",
              },
              {
                name: "Klinik Kesihatan Kangar",
                phone: "04-977 1234",
                category: "medical-services",
              },
              {
                name: "Poliklinik Komuniti Kangar",
                phone: "04-977 5678",
                category: "medical-services",
              },

              // Disaster Responses
              {
                name: "Balai Bomba Kangar",
                phone: "04-976 4444",
                category: "disaster-responses",
              },
              {
                name: "APM Perlis (Civil Defense)",
                phone: "04-976 1199",
                category: "disaster-responses",
              },

              // Infrastructure Services
              {
                name: "JKR Perlis",
                phone: "04-976 2222",
                category: "infrastructure-services",
              },
              {
                name: "Air Perlis",
                phone: "04-976 5555",
                category: "infrastructure-services",
              },
            ],
          },
          {
            cityId: "Arau",
            cityName: "Arau",
            contacts: [
              // Medical Services
              {
                name: "Klinik Kesihatan Arau",
                phone: "04-986 1234",
                category: "medical-services",
              },
              {
                name: "Hospital Arau",
                phone: "04-986 3333",
                category: "medical-services",
              },

              // Disaster Responses
              {
                name: "Balai Bomba Arau",
                phone: "04-986 4444",
                category: "disaster-responses",
              },
              {
                name: "PDRM Arau",
                phone: "04-986 1222",
                category: "disaster-responses",
              },

              // Infrastructure Services
              {
                name: "Majlis Daerah Arau",
                phone: "04-986 1000",
                category: "infrastructure-services",
              },
              {
                name: "TNB Arau",
                phone: "04-986 1777",
                category: "infrastructure-services",
              },
            ],
          },
        ],
      },
      {
        stateId: "terengganu",
        stateName: "Terengganu",
        cities: [
          {
            cityId: "Kuala Terengganu",
            cityName: "Kuala Terengganu",
            contacts: [
              // Medical Services
              {
                name: "Hospital Kuala Terengganu",
                phone: "09-621 2121",
                category: "medical-services",
              },
              {
                name: "KPJ Terengganu Specialist Hospital",
                phone: "09-622 9191",
                category: "medical-services",
              },
              {
                name: "Klinik Kesihatan Kuala Terengganu",
                phone: "09-622 1234",
                category: "medical-services",
              },

              // Disaster Responses
              {
                name: "Balai Bomba Kuala Terengganu",
                phone: "09-622 4444",
                category: "disaster-responses",
              },
              {
                name: "APM Terengganu (Civil Defense)",
                phone: "09-623 1199",
                category: "disaster-responses",
              },

              // Infrastructure Services
              {
                name: "Air Terengganu Sdn Bhd",
                phone: "09-622 5555",
                category: "infrastructure-services",
              },
              {
                name: "TNB Emergency Hotline",
                phone: "09-622 1777",
                category: "infrastructure-services",
              },
            ],
          },
          {
            cityId: "Kemaman",
            cityName: "Kemaman",
            contacts: [
              // Medical Services
              {
                name: "Hospital Kemaman",
                phone: "09-859 3333",
                category: "medical-services",
              },
              {
                name: "Klinik Kesihatan Chukai",
                phone: "09-859 1234",
                category: "medical-services",
              },

              // Disaster Responses
              {
                name: "Balai Bomba Kemaman",
                phone: "09-859 4444",
                category: "disaster-responses",
              },
              {
                name: "PDRM Kemaman",
                phone: "09-859 1222",
                category: "disaster-responses",
              },

              // Infrastructure Services
              {
                name: "Majlis Perbandaran Kemaman",
                phone: "09-859 1000",
                category: "infrastructure-services",
              },
              {
                name: "JKR Kemaman",
                phone: "09-859 2222",
                category: "infrastructure-services",
              },
            ],
          },
          {
            cityId: "Dungun",
            cityName: "Dungun",
            contacts: [
              // Medical Services
              {
                name: "Hospital Dungun",
                phone: "09-848 3333",
                category: "medical-services",
              },
              {
                name: "Klinik Kesihatan Dungun",
                phone: "09-848 1234",
                category: "medical-services",
              },

              // Disaster Responses
              {
                name: "Balai Bomba Dungun",
                phone: "09-848 4444",
                category: "disaster-responses",
              },
              {
                name: "PDRM Dungun",
                phone: "09-848 1222",
                category: "disaster-responses",
              },

              // Infrastructure Services
              {
                name: "Majlis Daerah Dungun",
                phone: "09-848 1000",
                category: "infrastructure-services",
              },
              {
                name: "JKR Dungun",
                phone: "09-848 2222",
                category: "infrastructure-services",
              },
            ],
          },
        ],
      },
      {
        stateId: "sabah",
        stateName: "Sabah",
        cities: [
          {
            cityId: "Kota Kinabalu",
            cityName: "Kota Kinabalu",
            contacts: [
              // Medical Services
              {
                name: "Queen Elizabeth Hospital",
                phone: "088-517 555",
                category: "medical-services",
              },
              {
                name: "Gleneagles Kota Kinabalu",
                phone: "088-518 888",
                category: "medical-services",
              },
              {
                name: "Klinik Kesihatan Luyang",
                phone: "088-211 333",
                category: "medical-services",
              },

              // Disaster Responses
              {
                name: "Bomba Kota Kinabalu",
                phone: "088-212 444",
                category: "disaster-responses",
              },
              {
                name: "APM Sabah",
                phone: "088-217 999",
                category: "disaster-responses",
              },

              // Infrastructure Services
              {
                name: "JKR Sabah",
                phone: "088-255 555",
                category: "infrastructure-services",
              },
              {
                name: "SESB Kota Kinabalu",
                phone: "088-218 111",
                category: "infrastructure-services",
              },
            ],
          },
          {
            cityId: "Sandakan",
            cityName: "Sandakan",
            contacts: [
              // Medical Services
              {
                name: "Hospital Duchess of Kent",
                phone: "089-212 111",
                category: "medical-services",
              },
              {
                name: "KPJ Sabah Specialist Hospital",
                phone: "089-210 222",
                category: "medical-services",
              },

              // Disaster Responses
              {
                name: "Bomba Sandakan",
                phone: "089-213 444",
                category: "disaster-responses",
              },
              {
                name: "PDRM Sandakan",
                phone: "089-211 222",
                category: "disaster-responses",
              },

              // Infrastructure Services
              {
                name: "Majlis Perbandaran Sandakan",
                phone: "089-210 000",
                category: "infrastructure-services",
              },
              {
                name: "JKR Sandakan",
                phone: "089-214 222",
                category: "infrastructure-services",
              },
            ],
          },
          {
            cityId: "Semporna",
            cityName: "Semporna",
            contacts: [
              // Medical Services
              {
                name: "Hospital Semporna",
                phone: "089-781 333",
                category: "medical-services",
              },
              {
                name: "Klinik Kesihatan Semporna",
                phone: "089-782 123",
                category: "medical-services",
              },

              // Disaster Responses
              {
                name: "Bomba Semporna",
                phone: "089-783 444",
                category: "disaster-responses",
              },
              {
                name: "PDRM Semporna",
                phone: "089-782 222",
                category: "disaster-responses",
              },

              // Infrastructure Services
              {
                name: "Majlis Daerah Semporna",
                phone: "089-781 100",
                category: "infrastructure-services",
              },
              {
                name: "JKR Semporna",
                phone: "089-782 200",
                category: "infrastructure-services",
              },
            ],
          },
        ],
      },
      {
        stateId: "sarawak",
        stateName: "Sarawak",
        cities: [
          {
            cityId: "Kuching",
            cityName: "Kuching",
            contacts: [
              // Medical Services
              {
                name: "Sarawak General Hospital",
                phone: "082-276 666",
                category: "medical-services",
              },
              {
                name: "Normah Medical Specialist Centre",
                phone: "082-440 055",
                category: "medical-services",
              },
              {
                name: "Klinik Kesihatan Petra Jaya",
                phone: "082-445 123",
                category: "medical-services",
              },

              // Disaster Responses
              {
                name: "Bomba Kuching",
                phone: "082-245 444",
                category: "disaster-responses",
              },
              {
                name: "APM Sarawak",
                phone: "082-241 999",
                category: "disaster-responses",
              },

              // Infrastructure Services
              {
                name: "JKR Sarawak",
                phone: "082-244 555",
                category: "infrastructure-services",
              },
              {
                name: "SESCO Kuching",
                phone: "082-443 111",
                category: "infrastructure-services",
              },
            ],
          },
          {
            cityId: "Miri",
            cityName: "Miri",
            contacts: [
              // Medical Services
              {
                name: "Miri Hospital",
                phone: "085-420 333",
                category: "medical-services",
              },
              {
                name: "Columbia Asia Hospital - Miri",
                phone: "085-437 755",
                category: "medical-services",
              },

              // Disaster Responses
              {
                name: "Bomba Miri",
                phone: "085-433 444",
                category: "disaster-responses",
              },
              {
                name: "PDRM Miri",
                phone: "085-433 222",
                category: "disaster-responses",
              },

              // Infrastructure Services
              {
                name: "Majlis Bandaraya Miri",
                phone: "085-433 000",
                category: "infrastructure-services",
              },
              {
                name: "JKR Miri",
                phone: "085-434 222",
                category: "infrastructure-services",
              },
            ],
          },
          {
            cityId: "Sibu",
            cityName: "Sibu",
            contacts: [
              // Medical Services
              {
                name: "Sibu Hospital",
                phone: "084-343 333",
                category: "medical-services",
              },
              {
                name: "Sibu Specialist Medical Centre",
                phone: "084-336 111",
                category: "medical-services",
              },

              // Disaster Responses
              {
                name: "Bomba Sibu",
                phone: "084-331 444",
                category: "disaster-responses",
              },
              {
                name: "PDRM Sibu",
                phone: "084-332 222",
                category: "disaster-responses",
              },

              // Infrastructure Services
              {
                name: "Sibu Municipal Council",
                phone: "084-331 100",
                category: "infrastructure-services",
              },
              {
                name: "JKR Sibu",
                phone: "084-332 200",
                category: "infrastructure-services",
              },
            ],
          },
        ],
      },
    ];

    // Loop through each state in the data
    for (const state of statesData) {
      //create a reference for the state document in Firestore
      const stateRef = doc(db, "states", state.stateId);

      //add the state document in Firestore (attribute 1)
      await setDoc(stateRef, { stateName: state.stateName });
      console.log(`✅ Added state: ${state.stateName}`);

      // Loop through each city in the state
      for (const city of state.cities) {
        //create a reference for the city document inside the state collection (attribute 2)
        const cityRef = doc(collection(stateRef, "cities"), city.cityId);

        await setDoc(cityRef, { cityName: city.cityName });
        console.log(`✅ Added city: ${city.cityName} under ${state.stateName}`);

        // Loop through each contact in the city
        for (const contact of city.contacts) {
          const contactDocRef = doc(
            collection(cityRef, "contacts"),
            contact.name.toLowerCase().replace(/\s+/g, "")
          );

          const contactDocSnap = await getDoc(contactDocRef);
          if (!contactDocSnap.exists()) {
            await setDoc(contactDocRef, contact);
            console.log(
              `✅ ${contact.name} added successfully under ${city.cityName}`
            );
          } else {
            console.log(
              `⚠️ ${contact.name} already exists in ${city.cityName}, skipping...`
            );
          }
        }
      }
    }
  } catch (error) {
    console.error("❌ Error adding document: ", error);
  }
};

// Run Function
loginAndAddData();
