"use strict";

// Mission pack.docx, from the group’s Google Drive. Group ruling: score Hold the Fields at the end of round six.
const HOUSE_MISSION_PACK = {
  "url": "https://drive.google.com/open?id=1icyjQMG_WjaHl8hb8-2fNtJUc8YYChYS",
  "shared": "<p><strong>Objective control.</strong> You capture an objective if you have a unit within 15cms of it in the end phase and your opponent does not. An objective is contested if both sides have a unit within 15cms of it in the end phase. Units from broken formations or from formations that have rallied that end phase cannot capture or contest objectives. Aircraft which have landed may not capture an objective on the same turn that it lands. However, a landed aircraft may immediately contest an objective. Check at the end of each turn to see how many objectives you control. Objectives do not have a “memory” and you will lose control of any you have captured if there are no friendly units within 15cms of them at the end of any subsequent turn.</p>\n<p><strong>Setup Spacecraft &amp; Garrisons</strong>. If either player is using spacecraft then they are set up before any other units (see 4.3). Units entering play via planetfall should be placed to one side at this time too (see 4.4). On-table garrison units are set up after spacecraft have been set up. The following types of formations may be set up on the table as “garrisons” at the start of the game:</p>\n<p>• Formations where half or more of the units (rounding up) are scouts OR</p>\n<p>• Formations where no more than one of the units has a move greater than 15cms, and where none of the units are war engines OR</p>\n<p>• Any formations that include units with a speed of 0 (zero).</p>\n<p>Players take it in turns to set up one garrison at a time, starting with the player with the higher strategy rating. Garrisons must be set up so that they have at least one unit within 15cm of an objective in the player’s own half of the table. No units may be set up in the opponent’s half of the table or in impassable terrain. Units may be set up in dangerous terrain (it’s assumed that they took their time getting into position in order to do so safely!) Each player may start up to two of their garrisoned formations on Overwatch. That Overwatch is “carried over” into the first turn.</p>\n<p><strong>Tiebreak</strong>. Each player scores a number of victory points equal to the full points value of any enemy formations that have been completely destroyed, plus the full points value of any enemy formations that are broken and have been reduced to half strength or less, plus half the value of any formation reduced to half strength or less but is not broken, plus half the value of any formation that is broken but is above half strength.</p>",
  "missions": [
    {
      "title": "Frontal Assault",
      "sections": [
        {
          "title": "Deployment zones",
          "paragraphs": [
            "<p>Players roll-off, add their strategy rating. The winner decides deployment zones.</p>"
          ],
          "map": "assets/missions/frontal-assault.png",
          "alt": "Opposing deployment strips along the long edges of the table."
        },
        {
          "title": "Place Objective Markers",
          "paragraphs": [
            "<p>Take it in turns, starting with roll-off winner, to place one objective marker on the table. The first objective a player sets up must be placed on their own table edge. The remaining two objectives must be set up in their opponent’s half of the table, at least 30cm away from the opponent’s table edge and 30cm away from any other objectives that have already been placed.</p>"
          ]
        },
        {
          "title": "Deployment",
          "paragraphs": [
            "<p>Set up Spacecraft starting with roll-off winner</p>",
            "<p>Set up Garrisons one at a time starting with roll-off winner</p>",
            "<p>Declare reserves and ways reserved formation will enter play one at a time starting with roll-off winner</p>",
            "<p>Set up regular formations one at a time starting with roll-off winner</p>"
          ]
        },
        {
          "title": "Victory Conditions",
          "paragraphs": [
            "<p>The game lasts for four rounds. You must check to see if either player has won at the end of the third and fourth rounds. You win if you have achieved two of these goals in the end phase of turns three or four, and you have achieved more goals than your opponent.</p>",
            "<p><strong>Blitzkrieg:</strong> Capturing the objective that was set up on the opponent’s table edge at the start of the game.</p>",
            "<p><strong>Break Their Spirit:</strong> Destroying (not breaking) the formation worth the most points in the opposing army. If several formations are tied for the most points, you achieve this goal by destroying any one of them.</p>",
            "<p><strong>Defend To Flag:</strong> Control all three objectives in your half of the table.</p>",
            "<p><strong>Take And Hold:</strong> Capturing a total of two objectives in your opponent’s half of the table.</p>",
            "<p><strong>They Shall Not Pass:</strong> There are no unbroken enemy formations in your half of the table.</p>"
          ]
        }
      ]
    },
    {
      "title": "Grab and Hold",
      "sections": [
        {
          "title": "Deployment zones",
          "paragraphs": [
            "<p>Players roll-off, add their strategy rating. The winner decides deployment zones. The attacker always goes first.</p>"
          ],
          "map": "assets/missions/grab-and-hold.png",
          "alt": "From left to right: attacker, no-man’s land, defender and target zone."
        },
        {
          "title": "Place Objective Markers",
          "paragraphs": [
            "<p>The attacker places three objective markers within the target zone, at least 30cm away from any other objectives that have already been placed.</p>"
          ]
        },
        {
          "title": "Deployment",
          "paragraphs": [
            "<p>Set up Spacecraft (Attacker first)</p>",
            "<p>Set up Garrisons (Defender only)</p>",
            "<p>Declare reserves and ways reserved formation will enter play one at a time starting with attacker</p>",
            "<p>The defender set up their whole army first, followed by the attacker.</p>"
          ]
        },
        {
          "title": "Victory Conditions",
          "paragraphs": [
            "<p>The game lasts for four rounds. At the end of the fourth round, victory points are counted.</p>",
            "<p>Destroyed or Broken enemy formations gives 1VP</p>",
            "<p>Killing enemy Supreme Commander give 2VP</p>",
            "<p><strong>Attacker:</strong> Each controlled objective gives 2VP</p>",
            "<p><strong>Attacker:</strong> Each unbroken friendly formation fully within Target zone gives 1VP</p>",
            "<p><strong>Defender:</strong> Each attacking formation still in the attacker deployment zone or No-Man’s land gives 1VP</p>"
          ]
        }
      ]
    },
    {
      "title": "Hold the Fields",
      "sections": [
        {
          "title": "Deployment zones",
          "paragraphs": [
            "<p>Players roll-off, add their strategy rating. The winner decides deployment zones.</p>"
          ],
          "map": "assets/missions/hold-the-fields.png",
          "alt": "Opposite deployment quarters with the centre excluded."
        },
        {
          "title": "Place Objective Markers",
          "paragraphs": [
            "<p>Both players place two objectives, one in their own deployment zone and one in either one of the neutral quarters, at least 30cm from any objectives and table edges.</p>"
          ]
        },
        {
          "title": "Deployment",
          "paragraphs": [
            "<p>Set up Spacecraft starting with roll-off winner</p>",
            "<p>Declare reserves and ways reserved formation will enter play one at a time starting with roll-off winner</p>",
            "<p>Before the battle, the players must split their force in three detachments A (800pts) B (1600pts) and C (2600pts). Detachment B begins the game deployed on their side’s table quarter. Players start deploying one formation at a time starting with roll-off loser. No units may start within 30cm of the table center. On the second round formations in detachment C must move onto the table from their side’s table edge using Double order. On the third round formations in detachment A can either move onto the table the same way or they can attempt a riskier drop: use the normal rules for Self-Planetfall, with all formations in the detachment using the same drop zone coordinates. Roll a Dangerous Terrain test for every unit. Using the drop option must be decided before the battle. Formations coming in from table edges that failed their initiative test must use Hold action to move into the table. Should there be no space to move on; the formation must wait until the next round.</p>"
          ]
        },
        {
          "title": "Victory Conditions",
          "paragraphs": [
            "<p>The game lasts for six rounds. At the end of the sixth round, victory points are counted.</p>",
            "<p>Killing enemy Supreme Commander gives 2VP</p>",
            "<p>Each table quarter that has friendly unbroken formation formations wholly within it and no unbroken enemy formations  wholly within it gives 2VP</p>",
            "<p>Controlling the objective in the enemy deployment zone gives 3VP</p>",
            "<p>Controlling the objective in the neutral quarters gives 2VP</p>",
            "<p>Controlling the objective in your own deployment zone gives 3VP</p>"
          ]
        }
      ]
    },
    {
      "title": "Escalating Skirmish",
      "sections": [
        {
          "title": "Deployment zones",
          "paragraphs": [
            "<p>Players roll-off, add their strategy rating. The winner decides deployment zones.</p>"
          ],
          "map": "assets/missions/escalating-skirmish.png",
          "alt": "Opposite deployment corners on a diagonal battlefield."
        },
        {
          "title": "Place Objective Markers",
          "paragraphs": [
            "<p>Take it in turns, starting with roll-off winner, to place one objective marker on the table. The first objective a player sets up must be placed touching the table edge within 30cm of their deployment corner. The remaining two objectives must be set up in their opponent’s half of the table, within 30cm of the center line and 30cm away from any other objectives that have already been placed.</p>"
          ]
        },
        {
          "title": "Deployment",
          "paragraphs": [
            "<p>Set up Spacecraft starting with roll-off winner</p>",
            "<p>Declare reserves and ways reserved formation will enter play one at a time starting with roll-off winner</p>",
            "<p>Before the battle, the players must split their force in three detachments A (800pts) B (1600pts) and C (2600pts). Detachment A must consist of only ground unit formations and begins the game deployed within 30cm of their deployment corner. On the second round formations in detachment B must move onto the table using Double order from a point of a table edge within 30cm of their deployment corner. In the third round detachment C does the same. Formations that failed their initiative test must use Hold action to move into the table. Should there be no space to move on; the formation must wait until the next round.</p>"
          ]
        },
        {
          "title": "Victory Conditions",
          "paragraphs": [
            "<p>The game lasts for six rounds. You must check to see if either player has won at the end of the fourth round and onwards. You win if you have achieved two of these goals in the end phase, and you have achieved more goals than your opponent.</p>",
            "<p><strong>Blitzkrieg:</strong> Capturing the objective that was set up on the opponent’s table edge at the start of the game.</p>",
            "<p><strong>Break Their Spirit:</strong> Destroying (not breaking) the formation worth the most points in the opposing army. If several formations are tied for the most points, you achieve this goal by destroying any one of them.</p>",
            "<p><strong>Defend To Flag:</strong> Control all three objectives in your half of the table.</p>",
            "<p><strong>Take And Hold:</strong> Capturing a total of two objectives in your opponent’s half of the table.</p>",
            "<p><strong>They Shall Not Pass:</strong> There are no unbroken enemy formations in your half of the table.</p>"
          ]
        }
      ]
    },
    {
      "title": "Death in the shade",
      "sections": [
        {
          "title": "Deployment zones",
          "paragraphs": [
            "<p>Players roll-off, add their strategy rating. The winner decides deployment zones. The attacker always goes first.</p>"
          ],
          "map": "assets/missions/death-in-the-shade.png",
          "alt": "Attackers on both short edges, defender in the central band."
        },
        {
          "title": "Deployment",
          "paragraphs": [
            "<p>Set up Spacecraft starting with defender</p>",
            "<p>Declare reserves and ways reserved formation will enter play one at a time starting with attacker</p>",
            "<p>Before the battle, the players must split their force in three detachments A (800pts) B (1600pts) and C (2600pts). The players must put as many aircraft as possible in detachment A. Defenders detachment A will not be fielded. The defender deploys detachment C in their deployment zone, followed by the attacker deploying detachment B on one of the flanks and detachment C on the other. In the second round, the defender must choose one of their table edges. Formations in the detachment B must move onto the table from there using Double order. In the third round the attacker must choose one of their table edges. Formations in their detachment A must move onto the table from there using Double order. Formations that failed their initiative test must use Hold action to move into the table. Should there be no space to move on; the formation must wait until the next round.</p>"
          ]
        },
        {
          "title": "Victory Conditions",
          "paragraphs": [
            "<p>The game lasts five rounds. At the end of the fifth round, victory points are counted.</p>",
            "<p>Killing enemy Supreme Commander gives 2VP</p>",
            "<p><strong>Attacker:</strong> Destroyed or broken enemy formations give 1VP</p>",
            "<p><strong>Defender:</strong> Each surviving formation gives 2VP</p>"
          ]
        }
      ]
    },
    {
      "title": "Storm the Pass",
      "sections": [
        {
          "title": "Deployment zones",
          "paragraphs": [
            "<p>Players roll-off, add their strategy rating. The winner decides deployment zones. The attacker always goes first.</p>"
          ],
          "map": "assets/missions/storm-the-pass.png",
          "alt": "Attacker on the left short edge, defender on the right, with reserve entry zones on both long edges."
        },
        {
          "title": "Place Objective Markers",
          "paragraphs": [
            "<p>The attacker places three objectives. One is placed in contact with a short table edge in the defender&#x27;s deployment zone. The other two placed in the defenders deployment zone 30cm away from any other objectives that have already been placed and deployment zone edges.</p>"
          ]
        },
        {
          "title": "Deployment",
          "paragraphs": [
            "<p>Set up Spacecraft starting with defender</p>",
            "<p>Set up Garrisons, up to 60cm from the deployment table edge (Attacker only only)</p>",
            "<p>Declare reserves and ways reserved formation will enter play one at a time starting with attacker</p>",
            "<p>Before the battle, the defender must split a 1000pts detachment as reserves. The defender deploys the rest of their force in the deployment zone. Then the attacker deploys their entire force up to 15cm from the opposing table edge. Starting with the fourth round the defender can bring out reinforcements from marked zones using double action. Formations that failed their initiative test must use Hold action to move into the table. Should there be no space to move on; the formation must wait until the next round.</p>"
          ]
        },
        {
          "title": "Entrenchment",
          "paragraphs": [
            "<p>All defending INF, LV and AV units begin the game entrenched. Until they move or participate in Engagement , they count as being in cover. INF units get 4+ cover save, LV/AV get 5+ cover save.</p>"
          ]
        },
        {
          "title": "Victory Conditions",
          "paragraphs": [
            "<p>The game lasts for six rounds. You must check to see if either player has won at the end of the fourth round and onwards. One side achieved both of their objectives and their opponent didn&#x27;t, they won. On the sixth round achieving one, while the opponent has zero will be considered victory.</p>",
            "<p><strong>Defender:</strong> Defend To Flag, Break Their Spirit</p>",
            "<p><strong>Attacker:</strong> Blitzkrieg, Take And Hold</p>"
          ]
        }
      ]
    }
  ]
};
