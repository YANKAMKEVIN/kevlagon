# Kevlagon : écrit prompts/*.txt pour la génération d'images (Codex).
# Usage : python3 ecrire_prompts.py && ./tout.sh
import os
os.makedirs("prompts", exist_ok=True)
T = "Fond avec une VRAIE TRANSPARENCE (canal alpha), aucun décor, aucune ombre portée, aucun texte, aucune lettre."
ADN = """PROJET : « Kevlagon », jeu vidéo 2D ORIGINAL et paisible de pêche et d'exploration dans un archipel tropical imaginaire, pour téléphone et ordinateur. Le phare de l'île Brume s'est éteint, son gardien Élio a disparu en laissant des bouteilles à la mer ; une immense raie lumineuse, la Veilleuse, se nourrit de lumière. Œuvre ORIGINALE : ne reprends aucun personnage, logo, style signature ni élément d'un jeu, film ou dessin animé existant.

STYLE VERROUILLÉ (identique pour toutes les images du jeu) : illustration 2D peinte façon aquarelle et gouache de livre illustré haut de gamme, digne d'un jeu indépendant commercial très soigné. Formes douces, silhouettes lisibles, fins contours bleu nuit (#0b2540) légèrement irréguliers, texture de pinceau et grain de papier discrets, lumière dorée et reflets scintillants sur l'eau. Palette maîtresse : turquoise lagon #48cdc8, lagon clair #96eede, bleu récif #22a0b4, bleu du large #16628f, bleu abysse #0a2656, sable #f6e2b2, vert palme #5f9a4e, corail #ff8a5c, or #ffd479, crème #fff7e6. Ambiance : sereine, merveilleuse, un peu mystérieuse. Pas de texte, pas de lettres, pas de chiffres, pas de signature, pas de filigrane."""
open("prompts/_ADN.txt", "w").write(ADN)


def w(i, txt):
    open(f"prompts/{i}.txt", "w").write(txt.strip() + "\n")


CALME = "Le TIERS CENTRAL de l'image reste calme et peu détaillé (eau ou ciel uni) car un logo et des boutons s'y poseront."
w("titre", "ILLUSTRATION CLÉ D'ÉCRAN TITRE en format PAYSAGE (3:2, horizontal), sans aucun texte. Vue en plongée douce sur un lagon turquoise au coucher du soleil : un petit bateau de pêche en bois avec une cabine rouge et une lanterne allumée glisse sur l'eau, une bouteille à la mer flotte près de lui, des îlots de sable et de palmiers, et au loin sur un rocher un phare blanc rayé de rouge ÉTEINT. Sous la surface, une immense silhouette de raie pâle et lumineuse se devine. Ciel abricot et corail. " + CALME)
w("titre_portrait", "ILLUSTRATION CLÉ D'ÉCRAN TITRE en format PORTRAIT (2:3, vertical), sans aucun texte. Même scène : lagon turquoise au coucher du soleil, petit bateau de pêche en bois à cabine rouge et lanterne allumée en bas, une bouteille à la mer qui flotte, îlots de palmiers sur les côtés, phare blanc rayé de rouge ÉTEINT au loin en haut, immense silhouette de raie lumineuse sous l'eau. Ciel abricot et corail. " + CALME)
w("port", "BANDEAU DE DÉCOR en format PAYSAGE (3:2, horizontal), sans personnage ni texte. Le petit port de pêche de Lagon-Clair en fin d'après-midi : cabane de bois au toit rouge sur une île de sable et de palmiers, long ponton en bois, caisses, nasses, filets qui sèchent, fanion corail, lanternes, eau turquoise transparente. La moitié INFÉRIEURE est une eau calme et peu détaillée.")
w("phare", "BANDEAU DE DÉCOR en format PAYSAGE (3:2, horizontal), sans personnage ni texte. L'île Brume à la tombée de la nuit : un phare blanc rayé de rouge ÉTEINT sur un rocher, brume légère, mer bleu profond, premières étoiles, et à ses pieds une bouteille à la mer contenant un message roulé, échouée sur les galets. Mystérieux et beau. La moitié INFÉRIEURE est une mer calme.")
w("fin", "ILLUSTRATION DE FIN en format PAYSAGE (3:2, horizontal), sans aucun texte. La nuit sur l'archipel : le phare blanc rayé de rouge de l'île Brume est RALLUMÉ et projette un grand faisceau doré dans le ciel étoilé ; une immense raie lumineuse pâle bleutée, la Veilleuse, jaillit de l'eau en arc gracieux en semant des gouttes scintillantes ; un petit bateau de pêche à lanterne la regarde, minuscule. Merveilleux et apaisant. " + CALME)
w("opaline", "Format carré. La Veilleuse : une immense raie manta ORIGINALE faite de lumière de lune, corps nacré blanc bleuté translucide, motifs lumineux bioluminescents turquoise, longues nageoires comme des ailes, petits yeux doux, traînée d'étincelles. Vue de dessus en trois quarts, en plein vol sous l'eau. Le sujet SEUL, entièrement visible avec une petite marge, centré. " + T)
