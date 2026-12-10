// ЗГЕНЕРОВАНО `tools/stories_game_build.py` (Choice, пробна версія). Руками не правити.
export const NUMBERS = {
 "source": "final_ep",
 "difficulty": {
  "name": "Нормально",
  "risk": 0.65,
  "rung_spread": 4.5
 },
 "start": {
  "age": 17,
  "mu": 56.5,
  "sd": 7.0,
  "min": 25,
  "max": 80,
  "disc_mu": 50,
  "disc_sd": 8,
  "disc_min": 25,
  "disc_max": 75,
  "trust": 50,
  "rel": 50.0,
  "pop": 20.0,
  "rep": 30.0,
  "fit_mean": 0.3,
  "fit_sd": 1.0
 },
 "roles": {
  "НАП": {
   "name": "Нападник",
   "w": {
    "sk1": 0.3,
    "sk2": 0.2,
    "sk3": 0.2,
    "fit": 0.15,
    "ment": 0.15
   },
   "t": {
    "sk1": "tech",
    "sk2": "phys",
    "sk3": "int",
    "fit": "phys",
    "ment": "char"
   }
  },
  "ВІН": {
   "name": "Вінгер",
   "w": {
    "sk1": 0.3,
    "sk2": 0.16,
    "sk3": 0.24,
    "fit": 0.15,
    "ment": 0.15
   },
   "t": {
    "sk1": "tech",
    "sk2": "int",
    "sk3": "phys",
    "fit": "phys",
    "ment": "char"
   }
  },
  "ДЕС": {
   "name": "Атакувальний півзахисник",
   "w": {
    "sk1": 0.26,
    "sk2": 0.3,
    "sk3": 0.14,
    "fit": 0.15,
    "ment": 0.15
   },
   "t": {
    "sk1": "tech",
    "sk2": "int",
    "sk3": "phys",
    "fit": "phys",
    "ment": "char"
   }
  },
  "ОПО": {
   "name": "Опорний",
   "w": {
    "sk1": 0.25,
    "sk2": 0.25,
    "sk3": 0.2,
    "fit": 0.15,
    "ment": 0.15
   },
   "t": {
    "sk1": "tech",
    "sk2": "int",
    "sk3": "phys",
    "fit": "phys",
    "ment": "char"
   }
  },
  "ЦПЗ": {
   "name": "Центральний півзахисник",
   "w": {
    "sk1": 0.25,
    "sk2": 0.25,
    "sk3": 0.15,
    "fit": 0.15,
    "ment": 0.2
   },
   "t": {
    "sk1": "tech",
    "sk2": "int",
    "sk3": "phys",
    "fit": "phys",
    "ment": "char"
   }
  },
  "ЦЗ": {
   "name": "Центральний захисник",
   "w": {
    "sk1": 0.25,
    "sk2": 0.25,
    "sk3": 0.2,
    "fit": 0.15,
    "ment": 0.15
   },
   "t": {
    "sk1": "tech",
    "sk2": "int",
    "sk3": "phys",
    "fit": "phys",
    "ment": "char"
   }
  },
  "БЗ": {
   "name": "Боковий захисник",
   "w": {
    "sk1": 0.25,
    "sk2": 0.225,
    "sk3": 0.2,
    "fit": 0.175,
    "ment": 0.15
   },
   "t": {
    "sk1": "tech",
    "sk2": "int",
    "sk3": "phys",
    "fit": "phys",
    "ment": "char"
   }
  }
 },
 "characters": {
  "Перфекціоніст-самотник": {
   "pack": {
    "tech": 3,
    "disc": 3,
    "fit": -3,
    "ment": -6
   },
   "social": {
    "rel": -5
   },
   "clubs": {
    "Барселона": 1,
    "Манчестер Сіті": 1,
    "Динамо Київ": 1,
    "Реал Мадрид": -1,
    "Челсі": -1
   }
  },
  "Трудяга": {
   "pack": {
    "fit": 3,
    "disc": 2,
    "tech": -6
   },
   "social": {
    "trust": 5,
    "pop": -4
   },
   "clubs": {
    "Арсенал": 1,
    "Челсі": 1,
    "Барселона": -1,
    "Манчестер Сіті": -1,
    "Дортмунд": -1
   }
  },
  "Лідер роздягальні": {
   "pack": {
    "ment": 7,
    "tech": -5
   },
   "social": {
    "rel": 10,
    "trust": 5
   },
   "clubs": {
    "Манчестер Сіті": 1,
    "Арсенал": 1,
    "Мілан": 1,
    "Динамо Київ": 1,
    "Реал Мадрид": -1,
    "Челсі": -1,
    "Дортмунд": -1
   }
  },
  "Шоумен": {
   "pack": {
    "tech": 6,
    "disc": -3,
    "ment": -3
   },
   "social": {
    "pop": 10,
    "rep": 3
   },
   "clubs": {
    "Реал Мадрид": 1,
    "Челсі": 1,
    "Дортмунд": 1,
    "Барселона": -1,
    "Арсенал": -1,
    "Мілан": -1,
    "Динамо Київ": -1
   }
  },
  "Самородок": {
   "pack": {
    "tech": 3,
    "int": 2,
    "phys": 3,
    "disc": -2,
    "ment": -2,
    "fit": -4
   },
   "social": {
    "trust": -5
   },
   "clubs": {
    "Манчестер Сіті": 1,
    "Реал Мадрид": 1,
    "Дортмунд": 1,
    "Барселона": -1,
    "Арсенал": -1,
    "Мілан": -1
   }
  },
  "Стратег": {
   "pack": {
    "int": 2,
    "ment": 4,
    "phys": -2,
    "fit": -5
   },
   "social": {},
   "clubs": {
    "Барселона": 1,
    "Мілан": 1,
    "Дортмунд": 1,
    "Динамо Київ": -1,
    "Челсі": -1
   }
  },
  "Одноклубник": {
   "pack": {
    "ment": 2,
    "disc": 3,
    "phys": -8
   },
   "social": {
    "trust": 5,
    "rel": 5,
    "pop": -5
   },
   "clubs": {
    "Барселона": 1,
    "Арсенал": 1,
    "Мілан": 1,
    "Динамо Київ": 1,
    "Манчестер Сіті": -1,
    "Реал Мадрид": -1,
    "Дортмунд": -1
   }
  },
  "Авантюрист": {
   "pack": {
    "phys": 2,
    "fit": 6,
    "int": -2,
    "disc": -3
   },
   "social": {
    "pop": 8,
    "trust": -5
   },
   "clubs": {
    "Реал Мадрид": 1,
    "Челсі": 1,
    "Манчестер Сіті": -1,
    "Арсенал": -1,
    "Мілан": -1,
    "Динамо Київ": -1
   }
  }
 },
 "cards": {
  "cap": 6,
  "cap_pm": 1,
  "risk_pm": 0.05,
  "temp": [
   "fit",
   "ment",
   "disc"
  ],
  "crisis_at": 29,
  "crisis_per_season": 1,
  "crisis_fall": {
   "pop": 45
  },
  "miss": {
   "trust": -2
  }
 },
 "season": {
  "growth": {
   "sk1": 4.26,
   "sk2": 3.88,
   "sk3": 4.25,
   "fit": 3.94,
   "ment": 3.92,
   "disc": 1.43,
   "trust": -0.97,
   "rel": 0.0
  },
  "norm": {
   "Реал Мадрид": 54.0,
   "Манчестер Сіті": 54.0,
   "Арсенал": 51.0,
   "Барселона": 50.0,
   "Челсі": 53.1,
   "Дортмунд": 49.9,
   "Мілан": 53.1,
   "Динамо Київ": 48.1
  },
  "rel_w": 0.12,
  "rel0": 50.0,
  "cuts": [
   -14,
   -7,
   0,
   7,
   14
  ],
  "base": 6.5,
  "per_delta": 0.05,
  "delta_min": -12,
  "delta_max": 25,
  "rung_bonus": 0.2,
  "noise": 0.18,
  "min": 5.5,
  "max": 8.6,
  "matches": 0.3,
  "miss_rating": 0.3,
  "age_weights": {
   "phys": 1,
   "int": 1,
   "char": 1,
   "tech": 1
  },
  "statuses": [
   "Поза планами",
   "Резерв",
   "Ротація",
   "Основа",
   "Ключовий гравець",
   "Лідер команди"
  ]
 },
 "match": {
  "base": {
   "team": 50,
   "risk": 38,
   "skill": 45,
   "self": 38
  },
  "unowned": 5,
  "pressure": 5,
  "late": 5,
  "value": {
   "гол": 3.0,
   "асист": 2.5,
   "порятунок": 2.5,
   "добре": 1.0,
   "надійно": 0.2,
   "невдало": -1.0,
   "пропустили": -3.0,
   "партнер": 0.2
  },
  "z_hi": 0.63,
  "z_lo": -0.55,
  "goal_moments": 2,
  "third": 0.25,
  "fourth_trust": 60,
  "free_trust": 75,
  "free_share": 0.3333333333333333,
  "partner": 0.75,
  "safe_chance": 0.8,
  "away_us": 0.22,
  "away_them": 0.22,
  "miss_trust": -1,
  "score": {
   "lead": {
    "safe": 0.8,
    "win": 0.85,
    "lose": 1.5
   },
   "trail": {
    "safe": -0.8,
    "win": 1.35,
    "lose": 0.7
   },
   "late": 1.25
  }
 },
 "coach": {
  "visible": 0.15,
  "match": 2.0,
  "own": 1.0,
  "miss": -3.0,
  "told": 2.0,
  "strict_trust": 45,
  "own_trust": 60,
  "strict": 1.5,
  "base": 1.0,
  "soft": 0.5
 },
 "timer": {
  "moment": [
   8,
   10
  ],
  "card": [
   12,
   20
  ],
  "max_cards_in_row": 2
 },
 "bridge": {
  "ages": {
   "first": 17,
   "last": 21
  },
  "late": {
   "19": {
    "growth": [
     {
      "sk1": 1.94,
      "sk2": 1.68,
      "sk3": 1.29,
      "fit": 1.3,
      "ment": 2.25,
      "disc": 1.34,
      "trust": -1.04,
      "rel": 0.0
     },
     {
      "sk1": 1.94,
      "sk2": 1.68,
      "sk3": 1.29,
      "fit": 1.3,
      "ment": 2.25,
      "disc": 1.34,
      "trust": -1.04,
      "rel": 0.0
     },
     {
      "sk1": 1.86,
      "sk2": 1.72,
      "sk3": 1.55,
      "fit": 1.84,
      "ment": 1.54,
      "disc": 1.28,
      "trust": -0.83,
      "rel": 0.0
     },
     {
      "sk1": 1.96,
      "sk2": 1.52,
      "sk3": 2.06,
      "fit": 1.9,
      "ment": 1.53,
      "disc": 1.69,
      "trust": -0.67,
      "rel": 0.0
     },
     {
      "sk1": 2.0,
      "sk2": 1.81,
      "sk3": 2.05,
      "fit": 2.29,
      "ment": 2.19,
      "disc": 1.44,
      "trust": -0.94,
      "rel": 0.0
     },
     {
      "sk1": 1.28,
      "sk2": 1.51,
      "sk3": 1.32,
      "fit": 1.83,
      "ment": 1.88,
      "disc": 1.55,
      "trust": -1.04,
      "rel": 0.0
     }
    ],
    "n": 2181,
    "coach": 0.278,
    "bought": 0.089,
    "pairs": [
     [
      "sk1",
      "fit",
      157
     ],
     [
      "sk1",
      "sk3",
      153
     ],
     [
      "sk3",
      "fit",
      148
     ],
     [
      "sk3",
      "sk1",
      145
     ],
     [
      "sk3",
      "sk2",
      140
     ],
     [
      "sk1",
      "ment",
      139
     ],
     [
      "sk2",
      "ment",
      139
     ],
     [
      "sk2",
      "sk1",
      135
     ],
     [
      "sk2",
      "sk3",
      130
     ],
     [
      "sk3",
      "ment",
      126
     ],
     [
      "sk1",
      "sk2",
      123
     ],
     [
      "sk2",
      "fit",
      123
     ],
     [
      "ment",
      "sk2",
      81
     ],
     [
      "fit",
      "ment",
      77
     ],
     [
      "fit",
      "sk1",
      70
     ],
     [
      "ment",
      "fit",
      70
     ],
     [
      "fit",
      "sk3",
      62
     ],
     [
      "ment",
      "sk3",
      60
     ],
     [
      "ment",
      "sk1",
      58
     ],
     [
      "fit",
      "sk2",
      45
     ]
    ]
   },
   "20": {
    "growth": [
     {
      "sk1": 0.58,
      "sk2": 0.71,
      "sk3": 0.7,
      "fit": 0.64,
      "ment": 0.45,
      "disc": 1.19,
      "trust": -0.53,
      "rel": 0.0
     },
     {
      "sk1": 0.58,
      "sk2": 0.71,
      "sk3": 0.7,
      "fit": 0.64,
      "ment": 0.45,
      "disc": 1.19,
      "trust": -0.53,
      "rel": 0.0
     },
     {
      "sk1": 0.58,
      "sk2": 0.71,
      "sk3": 0.7,
      "fit": 0.64,
      "ment": 0.45,
      "disc": 1.19,
      "trust": -0.53,
      "rel": 0.0
     },
     {
      "sk1": 0.8,
      "sk2": 0.65,
      "sk3": 0.69,
      "fit": 0.8,
      "ment": 0.5,
      "disc": 1.38,
      "trust": -0.84,
      "rel": 0.0
     },
     {
      "sk1": 0.65,
      "sk2": 0.77,
      "sk3": 0.7,
      "fit": 0.89,
      "ment": 0.73,
      "disc": 1.53,
      "trust": -0.64,
      "rel": 0.0
     },
     {
      "sk1": 0.56,
      "sk2": 0.65,
      "sk3": 0.53,
      "fit": 0.73,
      "ment": 0.68,
      "disc": 1.21,
      "trust": -0.72,
      "rel": -0.03
     }
    ],
    "n": 1863,
    "coach": 0.277,
    "bought": 0.081,
    "pairs": [
     [
      "sk2",
      "ment",
      143
     ],
     [
      "sk2",
      "sk1",
      134
     ],
     [
      "sk1",
      "sk2",
      127
     ],
     [
      "sk2",
      "sk3",
      123
     ],
     [
      "sk3",
      "sk2",
      122
     ],
     [
      "sk2",
      "fit",
      121
     ],
     [
      "sk1",
      "ment",
      119
     ],
     [
      "sk1",
      "fit",
      118
     ],
     [
      "sk3",
      "fit",
      116
     ],
     [
      "sk3",
      "ment",
      106
     ],
     [
      "sk1",
      "sk3",
      102
     ],
     [
      "sk3",
      "sk1",
      99
     ],
     [
      "ment",
      "sk2",
      66
     ],
     [
      "fit",
      "ment",
      63
     ],
     [
      "ment",
      "fit",
      63
     ],
     [
      "ment",
      "sk3",
      55
     ],
     [
      "fit",
      "sk2",
      50
     ],
     [
      "fit",
      "sk3",
      49
     ],
     [
      "ment",
      "sk1",
      49
     ],
     [
      "fit",
      "sk1",
      38
     ]
    ]
   },
   "21": {
    "growth": [
     {
      "sk1": 2.45,
      "sk2": 2.4,
      "sk3": 2.54,
      "fit": 2.31,
      "ment": 2.01,
      "disc": 1.13,
      "trust": -0.78,
      "rel": 0.0
     },
     {
      "sk1": 2.45,
      "sk2": 2.4,
      "sk3": 2.54,
      "fit": 2.31,
      "ment": 2.01,
      "disc": 1.13,
      "trust": -0.78,
      "rel": 0.0
     },
     {
      "sk1": 2.45,
      "sk2": 2.4,
      "sk3": 2.54,
      "fit": 2.31,
      "ment": 2.01,
      "disc": 1.13,
      "trust": -0.78,
      "rel": 0.0
     },
     {
      "sk1": 2.52,
      "sk2": 2.36,
      "sk3": 2.08,
      "fit": 2.12,
      "ment": 2.49,
      "disc": 1.43,
      "trust": -1.01,
      "rel": 0.0
     },
     {
      "sk1": 2.4,
      "sk2": 2.81,
      "sk3": 2.9,
      "fit": 2.01,
      "ment": 2.62,
      "disc": 1.41,
      "trust": -0.87,
      "rel": 0.0
     },
     {
      "sk1": 1.67,
      "sk2": 1.31,
      "sk3": 2.52,
      "fit": 2.53,
      "ment": 2.55,
      "disc": 1.6,
      "trust": -0.81,
      "rel": 0.0
     }
    ],
    "n": 1449,
    "coach": 0.271,
    "bought": 0.073
   }
  },
  "late_finals": {
   "Манчестер Сіті": {
    "title_won": 0.407,
    "cup_won": 0.428,
    "cup_lost": 0.341,
    "title_lost": 0.344,
    "survival": 0.0,
    "n": 789
   },
   "Арсенал": {
    "title_won": 0.286,
    "cup_won": 0.236,
    "cup_lost": 0.179,
    "title_lost": 0.302,
    "survival": 0.0,
    "n": 847
   },
   "Барселона": {
    "title_won": 0.526,
    "cup_won": 0.394,
    "cup_lost": 0.401,
    "title_lost": 0.297,
    "survival": 0.0,
    "n": 810
   },
   "Челсі": {
    "title_won": 0.116,
    "cup_won": 0.254,
    "cup_lost": 0.219,
    "title_lost": 0.287,
    "survival": 0.0,
    "n": 765
   },
   "Дортмунд": {
    "title_won": 0.188,
    "cup_won": 0.174,
    "cup_lost": 0.11,
    "title_lost": 0.288,
    "survival": 0.0,
    "n": 581
   },
   "Мілан": {
    "title_won": 0.167,
    "cup_won": 0.122,
    "cup_lost": 0.092,
    "title_lost": 0.261,
    "survival": 0.0,
    "n": 617
   },
   "Реал Мадрид": {
    "title_won": 0.574,
    "cup_won": 0.46,
    "cup_lost": 0.417,
    "title_lost": 0.319,
    "survival": 0.0,
    "n": 803
   },
   "Динамо Київ": {
    "title_won": 0.32,
    "cup_won": 0.288,
    "cup_lost": 0.285,
    "title_lost": 0.0,
    "survival": 0.23,
    "n": 281
   }
  },
  "levels": {
   "Реал Мадрид": 5,
   "Манчестер Сіті": 5,
   "Арсенал": 5,
   "Барселона": 5,
   "Челсі": 5,
   "Дортмунд": 4,
   "Мілан": 4,
   "Динамо Київ": 2
  },
  "adult": {
   "bar": {
    "Реал Мадрид": 67,
    "Манчестер Сіті": 67,
    "Арсенал": 67,
    "Барселона": 67,
    "Челсі": 67,
    "Дортмунд": 63,
    "Мілан": 63,
    "Динамо Київ": 55
   },
   "ease_to": 21,
   "shift_pm": 2,
   "call": 7.0,
   "call_pm": 2,
   "to": 18,
   "cuts": [
    -14,
    -7,
    0,
    7,
    14
   ],
   "floor": 0.85,
   "floor_pm": 0.05,
   "bump": [
    1,
    3
   ]
  },
  "youth_norm_from": 17,
  "growth": {
   "youth": {
    "mean": {
     "sk1": 2.26,
     "sk2": 1.72,
     "sk3": 1.93,
     "fit": 1.66,
     "ment": 1.55,
     "disc": 1.5,
     "trust": -0.96,
     "rel": 0.0
    },
    "n": 449,
    "mult": 1.0192
   },
   "adult": {
    "mean": {
     "sk1": 1.55,
     "sk2": 1.48,
     "sk3": 1.71,
     "fit": 1.44,
     "ment": 1.36,
     "disc": 1.35,
     "trust": -0.91,
     "rel": 0.0
    },
    "n": 1011,
    "mult": 0.9333
   }
  },
  "mult": {
   "youth": [
    0.5,
    0.7,
    0.9,
    1.0,
    1.1,
    1.2
   ],
   "adult": [
    0.85,
    0.85,
    0.9,
    1.0,
    1.1,
    1.2
   ]
  },
  "world": {
   "coach": {
    "youth": 0.258,
    "adult": 0.235
   },
   "bought": 0.051,
   "reset": 0.5,
   "reset_pm": 0.1,
   "reset_to": 45.0,
   "finals": {
    "Манчестер Сіті": {
     "title_won": 0.355,
     "cup_won": 0.393,
     "cup_lost": 0.369,
     "title_lost": 0.246,
     "survival": 0.0,
     "n": 107
    },
    "Арсенал": {
     "title_won": 0.322,
     "cup_won": 0.235,
     "cup_lost": 0.205,
     "title_lost": 0.385,
     "survival": 0.0,
     "n": 115
    },
    "Челсі": {
     "title_won": 0.13,
     "cup_won": 0.217,
     "cup_lost": 0.2,
     "title_lost": 0.39,
     "survival": 0.0,
     "n": 115
    },
    "Мілан": {
     "title_won": 0.169,
     "cup_won": 0.113,
     "cup_lost": 0.113,
     "title_lost": 0.278,
     "survival": 0.0,
     "n": 160
    },
    "Барселона": {
     "title_won": 0.496,
     "cup_won": 0.293,
     "cup_lost": 0.391,
     "title_lost": 0.355,
     "survival": 0.0,
     "n": 123
    },
    "Дортмунд": {
     "title_won": 0.154,
     "cup_won": 0.186,
     "cup_lost": 0.087,
     "title_lost": 0.273,
     "survival": 0.0,
     "n": 156
    },
    "Динамо Київ": {
     "title_won": 0.268,
     "cup_won": 0.289,
     "cup_lost": 0.307,
     "title_lost": 0.0,
     "survival": 0.361,
     "n": 142
    },
    "Реал Мадрид": {
     "title_won": 0.462,
     "cup_won": 0.419,
     "cup_lost": 0.444,
     "title_lost": 0.24,
     "survival": 0.0,
     "n": 93
    }
   }
  },
  "carry": {
   "trust_pull": 0.4,
   "trust_base": 35,
   "trust_per_m": 40,
   "trust_per_delta": 2,
   "trust_delta_lo": -10,
   "trust_delta_hi": 15,
   "trust_per_fit": 3,
   "rel_back": 0.25,
   "pop_decay": 0.6,
   "rep_decay": 0.85,
   "p0": 20.0,
   "kp": 40.0,
   "r0": 30.0,
   "kr": 40.0,
   "fame_bright": 0.04,
   "fame_title": 0.2,
   "youth_fame": 0.25
  },
  "minutes": {
   "rung": [
    0.0,
    0.3,
    0.6,
    0.85,
    1.0,
    1.0
   ],
   "matches": 34,
   "bench_thr": 45.0,
   "bench_pmax": 0.3,
   "bright_line": 8.0,
   "bright_sd": 0.75,
   "own_bright": 2
  },
  "breakthrough": {
   "base": [
    [
     18,
     0.6
    ],
    [
     21,
     0.45
    ],
    [
     23,
     0.27
    ],
    [
     25,
     0.12
    ],
    [
     99,
     0.0
    ]
   ],
   "k": [
    0.1,
    0.4,
    0.75,
    1.0
   ],
   "pmul": [
    0.58,
    1.0
   ],
   "rung_need": 3,
   "bright_need": 5,
   "pool": [
    15.0,
    25.0
   ],
   "young_kn": [
    1.0,
    1.0,
    3.54,
    12.74
   ],
   "disc_gate": 60,
   "disc_w": 20,
   "shares": [
    0.6,
    0.4
   ],
   "room": [
    [
     85,
     0.0
    ],
    [
     75,
     0.5
    ]
   ],
   "pairs": [
    [
     "sk1",
     "sk2",
     133
    ],
    [
     "sk3",
     "fit",
     123
    ],
    [
     "sk2",
     "ment",
     112
    ],
    [
     "sk1",
     "sk3",
     110
    ],
    [
     "sk3",
     "ment",
     107
    ],
    [
     "sk3",
     "sk1",
     106
    ],
    [
     "sk2",
     "sk1",
     103
    ],
    [
     "sk3",
     "sk2",
     102
    ],
    [
     "sk1",
     "ment",
     94
    ],
    [
     "sk1",
     "fit",
     90
    ],
    [
     "sk2",
     "sk3",
     84
    ],
    [
     "sk2",
     "fit",
     77
    ],
    [
     "ment",
     "fit",
     64
    ],
    [
     "ment",
     "sk2",
     61
    ],
    [
     "fit",
     "ment",
     47
    ],
    [
     "ment",
     "sk1",
     46
    ],
    [
     "ment",
     "sk3",
     42
    ],
    [
     "fit",
     "sk3",
     34
    ],
    [
     "fit",
     "sk2",
     33
    ],
    [
     "fit",
     "sk1",
     32
    ]
   ],
   "from_age": 17
  }
 },
 "injury": {
  "matches": 34,
  "axes": [
   "sk1",
   "sk2",
   "sk3",
   "fit",
   "ment"
  ],
  "neg_p": 0.35,
  "blow_p": 0.08,
  "sev_p": 0.875,
  "fit_low": 60,
  "fit_low_k": 0.7,
  "fit_high": 75,
  "gm": [
   1.3,
   1.15
  ],
  "gm_age": 20,
  "soc": {
   "t60": 60,
   "t75": 75,
   "v60": 0.9,
   "v75": 0.8
  },
  "norm": 0.94,
  "chance_pm": 10,
  "disc_at": 75,
  "disc_cut": 20,
  "disc_pm": 5,
  "share": [
   6,
   3,
   1
  ],
  "sev_k": 1.0,
  "tiers": [
   [
    2,
    5
   ],
   [
    6,
    12
   ],
   [
    18,
    28
   ]
  ],
  "short": 0.6666666666666666,
  "half": 0.5,
  "mark": [
   2,
   4,
   6
  ],
  "mark_pm": 1,
  "mark_rate": 0.05,
  "qty": {
   "share": 10,
   "tiers": 10,
   "sev": 10,
   "half": 10,
   "short": 10
  },
  "rate": {
   "17": 0.161,
   "18": 0.166,
   "19": 0.144,
   "20": 0.146,
   "21": 0.147
  },
  "growth": {
   "17": {
    "sk1": 0.23,
    "sk2": -1.43,
    "sk3": -0.28,
    "fit": -4.11,
    "ment": -1.58,
    "disc": -2.26,
    "trust": -5.8,
    "rel": 0.0
   },
   "18": {
    "sk1": -0.2,
    "sk2": -0.53,
    "sk3": -0.24,
    "fit": -3.07,
    "ment": -1.31,
    "disc": -1.99,
    "trust": -5.25,
    "rel": 0.0
   },
   "19": {
    "sk1": -0.51,
    "sk2": -0.44,
    "sk3": -0.02,
    "fit": -2.77,
    "ment": -1.12,
    "disc": -2.01,
    "trust": -5.02,
    "rel": 0.0
   },
   "20": {
    "sk1": -0.1,
    "sk2": -0.21,
    "sk3": -0.04,
    "fit": -2.1,
    "ment": -0.93,
    "disc": -1.73,
    "trust": -4.25,
    "rel": 0.0
   },
   "21": {
    "sk1": -0.02,
    "sk2": -0.55,
    "sk3": -0.07,
    "fit": -3.13,
    "ment": -1.54,
    "disc": -2.09,
    "trust": -5.38,
    "rel": 0.0
   }
  }
 }
};
