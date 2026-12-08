export const stateCoordinates = {
  "Pahang": { 
    districts: {
      "Kuantan": { 
        riskLevel: "High",
        evacuationCenters: [
          {
            name: "SK Kuantan",
            capacity: 500,
            currentOccupancy: 350,
            address: "Jalan Beserah, 25300 Kuantan",
            contact: "09-5133444",
            coordinate: { latitude: 3.8220, longitude: 103.3280 }
          },
          {
            name: "Kompleks Sukan Kuantan",
            capacity: 800,
            currentOccupancy: 600,
            address: "Jalan Teluk Sisek, 25050 Kuantan",
            contact: "09-5133555",
            coordinate: { latitude: 3.8150, longitude: 103.3400 }
          }
        ],
        floodArea: {
          coordinate: { latitude: 3.8177, longitude: 103.3333 },
          title: 'Kuantan Flood Area',
          description: 'Severe flooding in Kuantan district'
        }
      },
      Pekan: {
        riskLevel: "High",
        evacuationCenters: [
          {
            name: "Dewan Konvensyen Sultan Abu Bakar",
            capacity: 600,
            currentOccupancy: 450,
            address: "Pekan, Pahang",
            contact: "09-4221234",
            coordinate: { latitude: 3.4890, longitude: 103.3920 }
          }
        ],
        floodArea: {
          coordinate: { latitude: 3.4927, longitude: 103.3960 },
          title: 'Pekan Flood Area',
          description: 'High water levels in Pekan district'
        }
      }
    }
  },
  Johor: {
    districts: {
      Segamat: {
        riskLevel: "Moderate",
        evacuationCenters: [
          {
            name: "Dewan Jubli Intan",
            capacity: 400,
            currentOccupancy: 250,
            address: "Jalan Segamat, 85000 Segamat",
            contact: "07-9431234",
            coordinate: { latitude: 2.5031, longitude: 102.8157 }
          }
        ],
        floodArea: {
          coordinate: { latitude: 2.5031, longitude: 102.8157 },
          title: 'Segamat Flood Area',
          description: 'Moderate flooding in Segamat district'
        }
      },
      Muar: {
        riskLevel: "Moderate",
        evacuationCenters: [
          {
            name: "Dewan Maharani",
            capacity: 600,
            currentOccupancy: 300,
            address: "Jalan Petri, 84000 Muar",
            contact: "06-9521234",
            coordinate: { latitude: 2.0442, longitude: 102.5689 }
          }
        ],
        floodArea: {
          coordinate: { latitude: 2.0442, longitude: 102.5689 },
          title: 'Muar Flood Area',
          description: 'Moderate flooding in Muar district'
        }
      }
    }
  },
  Perak: {
    districts: {
      Kampar: {
        riskLevel: "Moderate",
        evacuationCenters: [
          {
            name: "Sekolah Menengah Kebangsaan Sentosa",
            capacity: 300,
            currentOccupancy: 290,
            address: "Taman Bandar Baru, 31900 Kampar, Perak",
            contact: "05-466 9587",
            coordinate: { latitude: 4.328296, longitude: 101.138479 }
          }
        ],
        floodArea: {
          coordinate: { latitude: 4.3222, longitude: 101.1250},
          title: 'Kampar Flood Area',
          description: 'Moderate flooding in Kampar district'
        }
      }
    }
  }
};