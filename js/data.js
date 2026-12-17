// Seed data. Replace sample values with real village information.
// Everything here is a placeholder shown until the admin edits content.
const SEED = {
  village: {
    name: "Sample Village", gp: "Sample Gram Panchayat",
    intro: "Sample Village is a close-knit community. Replace this text with the real village introduction and short history.",
    history: "Founded generations ago, the village has grown around agriculture and a strong tradition of shared festivals and community work.",
    stats: [["Population","—"],["Households","—"],["Wards","—"],["Schools","—"]],
    places: ["Primary School","Health Sub-Centre","Gram Panchayat Office","Community Hall","Water Tank","Village Temple"],
    contact: "Gram Panchayat Office, Sample Village (add approved public contact details)"
  },
  announcements: [
    {id:1,date:"2026-05-01",title:"Gram Sabha meeting on 15 June",body:"All residents are invited. Agenda: water supply and road repair plan.",authority:"Sarpanch, Gram Panchayat",important:true},
    {id:2,date:"2026-04-20",title:"Tax collection camp",body:"Property tax counter open at the Panchayat office 10am to 4pm.",authority:"Gram Sevak",important:false},
    {id:3,date:"2026-04-05",title:"Cleanliness drive results",body:"Thank you to all volunteers who joined the drive.",authority:"Gram Panchayat",important:false}
  ],
  events: [
    {id:1,name:"Gram Sabha Meeting",category:"Gram Panchayat",date:"2026-06-15",time:"10:00",location:"Community Hall",organizer:"Gram Panchayat",supporters:"Ward members",desc:"Quarterly Gram Sabha to discuss water supply and roads.",visibility:"public",status:"approved",icon:"🏛️",contrib:[]},
    {id:2,name:"Tree Plantation Drive",category:"Tree Plantation & Cleanliness",date:"2026-07-05",time:"07:30",location:"Village Pond Side",organizer:"Green Youth Group",supporters:"School students",desc:"Planting 200 saplings along the pond road.",visibility:"public",status:"approved",icon:"🌳",contrib:[{who:"Local Nursery",type:"Material",detail:"100 saplings"}]},
    {id:3,name:"Annual Village Festival",category:"Festival & Culture",date:"2025-11-12",time:"17:00",location:"Village Ground",organizer:"Festival Committee",supporters:"Villagers, local sponsors",desc:"Folk music, food stalls and cultural programs.",visibility:"public",status:"approved",icon:"🎉",contrib:[{who:"Village Traders Association",type:"Donation",detail:"Stage and lighting"}]},
    {id:4,name:"Inter-Village Kabaddi Cup",category:"Sports",date:"2025-12-20",time:"15:00",location:"School Ground",organizer:"Youth Club",supporters:"Gram Panchayat",desc:"Eight teams competed. Home team won the cup.",visibility:"public",status:"approved",icon:"🏆",contrib:[]},
    {id:5,name:"Independence Day Celebration",category:"National Day",date:"2025-08-15",time:"08:00",location:"Gram Panchayat Office",organizer:"Gram Panchayat",supporters:"School, Anganwadi",desc:"Flag hoisting and student programs.",visibility:"public",status:"approved",icon:"🇮🇳",contrib:[]},
    {id:6,name:"Free Health Camp",category:"Social Activity",date:"2025-09-10",time:"09:00",location:"Health Sub-Centre",organizer:"Health Committee",supporters:"District hospital team",desc:"General check-up and eye screening.",visibility:"public",status:"approved",icon:"🩺",contrib:[]}
  ],
  projects: [
    {id:1,year:"2025-26",title:"Village Road Repair (Main Road)",category:"Roads",location:"Ward 1-3",dept:"Public Works Committee",status:"Completed",start:"2025-06-01",end:"2025-10-30",actual:"2025-11-05",proposed:800000,approved:750000,spent:742000,desc:"Resurfacing of 2 km main road."},
    {id:2,year:"2025-26",title:"Drinking Water Pipeline Extension",category:"Water",location:"Ward 4-5",dept:"Water Committee",status:"In Progress",start:"2025-12-01",end:"2026-06-30",actual:"",proposed:1200000,approved:1100000,spent:640000,desc:"New pipeline and two public taps."},
    {id:3,year:"2025-26",title:"Primary School Toilet Block",category:"Education",location:"Primary School",dept:"Education Committee",status:"Completed",start:"2025-05-10",end:"2025-08-30",actual:"2025-08-25",proposed:350000,approved:350000,spent:338000,desc:"Separate toilets for boys and girls."},
    {id:4,year:"2026-27",title:"Solar Street Lights",category:"Street Lighting",location:"All wards",dept:"Gram Panchayat",status:"Approved",start:"2026-08-01",end:"2026-12-31",actual:"",proposed:600000,approved:550000,spent:0,desc:"40 solar lights on internal roads."},
    {id:5,year:"2026-27",title:"Drainage Line Ward 2",category:"Drainage",location:"Ward 2",dept:"Sanitation Committee",status:"Proposed",start:"",end:"",actual:"",proposed:450000,approved:0,spent:0,desc:"Covered drain to stop monsoon flooding."},
    {id:6,year:"2026-27",title:"Community Library Room",category:"Education",location:"Community Hall",dept:"Education Committee",status:"Under Review",start:"",end:"",actual:"",proposed:200000,approved:0,spent:0,desc:"Books and reading space for students."}
  ],
  suggestions: [
    {id:1,title:"Speed breakers near school",category:"Roads",desc:"Vehicles pass fast near the school gate.",by:"Resident A",visibility:"public",status:"Under Review",likes:7,comments:[{by:"Resident B",text:"Agree, very needed."}],response:""}
  ],
  complaints: [],
  volunteers: [],
  messages: {
    general:[{by:"Admin",text:"Welcome. Please follow the community rules: be respectful, no personal attacks.",t:"2026-05-01 09:00",admin:true}]
  },
  polls: [
    {id:1,q:"Which project should be the top priority for 2026-27?",options:["Drainage","Street lights","Library","Water supply"],votes:[3,5,2,6],open:true}
  ],
  schemes: [
    {name:"MGNREGA",desc:"Guaranteed wage employment for rural households.",eligibility:"Adult members of rural households willing to do unskilled manual work.",docs:"Job card, Aadhaar, bank passbook",url:"https://nrega.nic.in",updated:"2026-01-10"},
    {name:"PM Awas Yojana (Gramin)",desc:"Assistance for building a pucca house.",eligibility:"Rural households as per SECC criteria.",docs:"Aadhaar, bank account, land documents",url:"https://pmayg.nic.in",updated:"2026-01-10"},
    {name:"Swachh Bharat Mission (Gramin)",desc:"Support for household toilets and sanitation.",eligibility:"Households without a toilet.",docs:"Aadhaar, bank account",url:"https://swachhbharatmission.gov.in",updated:"2026-01-10"}
  ],
  audit: []
};
