import { pool } from './connection.js';
import fs from 'fs';
import path from 'path';

async function fixMovieVideos() {
  try {
    console.log('Fixing movie video assignments...');
    
    // Get all movies
    const [movies] = await pool.query('SELECT id, title, video_url FROM movies ORDER BY id');
    
    // Define correct video mappings based on file names
    const videoMappings = {
      'KESARI 2 A': '/uploads/1765806235698-213589975-KESARI_2_A.mp4',
      'KESARI 2 B': '/uploads/1765806305484-224953831-KESARI_2_B.mp4',
      'Avenger_InfinityWar': '/uploads/1765806685343-606847475-Avenger_Infinity_War_Sankara.mp4',
      'FIGHTER 2': '/uploads/1765807046094-794819881-FIGHTER_BY_GAHEZA_2.mp4',
      'ICE+ROAD': '/uploads/1765807381754-247748188-ICE_ROAD.mp4',
      'ICE_ROAD2_VEGEANCE': '/uploads/1765807519792-447098675-ICE_ROAD_2_VEGEANCE.mp4',
      'FLOOD A': '/uploads/1765807734217-319380893-FLOOD_A.mp4',
      'FLOOD B': '/uploads/1765807798291-112277180-FLOOD_B.mp4',
      'Nazal_2_Cartoon': '/uploads/1765808158538-208983835-Nazal_2_Cartoon_2025.mp4',
      'Love Story 2024': '/uploads/1765808158538-208983835-Nazal_2_Cartoon_2025.mp4',
      // Older movies
      'BONNE_APPETIT EP01': '/uploads/1763456221300-494978519-BONNE_APPETIT_EP_01.mp4',
      'WAR 2 A': '/uploads/1763459094060-525650917-WAR_2.mp4',
      'WAR 2 B': '/uploads/1763485148595-519547499-WAR_2_B.mp4',
      'BONNE_APPETIT EP02': '/uploads/1763578410230-839665828-BONNE_APPETIT_EP_02.mp4',
      'THE BAD GUYS Cartoon': '/uploads/1763627629088-880928422-THE_BAD_GUYS_Catoon.mp4',
      'Brick_Brick': '/uploads/1765542189359-623598259-Brick_Brick.mp4',
      '24_HOURS_TO_LIVE_A': '/uploads/1765542413036-907659755-24_HOURS_TO_LIVE_A_by_savimb.mp4',
      '24_HOURS_TO_LIVE_B': '/uploads/1765542457367-575754391-24_HOURS_TO_LIVE_B_by_savimb.mp4',
      'JURRASSIC WORLD REBIRTH': '/uploads/1765542607941-869157034-JURRASSIC_WORLD_REBIRTH.MP4',
      'NOBODY_PART.2. ROCKY 2025': '/uploads/1765542849108-488427304-NOBODY_PART.2.action._ROCKY_2025.mp4'
    };
    
    const conn = await pool.getConnection();
    
    for (const movie of movies) {
      const correctVideo = videoMappings[movie.title];
      
      if (correctVideo && movie.video_url !== correctVideo) {
        console.log(`Fixing ${movie.title}:`);
        console.log(`  Old: ${movie.video_url}`);
        console.log(`  New: ${correctVideo}`);
        
        await conn.query(
          'UPDATE movies SET video_url = ? WHERE id = ?',
          [correctVideo, movie.id]
        );
        
        console.log(`  ✓ Fixed`);
      } else if (!correctVideo) {
        console.log(`⚠ No mapping found for: ${movie.title}`);
      } else {
        console.log(`✓ Already correct: ${movie.title}`);
      }
    }
    
    conn.release();
    
    // Show the fixed results
    console.log('\nFixed movie videos:');
    const [fixedMovies] = await pool.query('SELECT id, title, video_url FROM movies ORDER BY id DESC LIMIT 10');
    console.table(fixedMovies);
    
  } catch (error) {
    console.error('Error fixing movie videos:', error);
  } finally {
    await pool.end();
  }
}

fixMovieVideos();
